import { randomUUID } from "node:crypto";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { capturingSender } from "@/lib/email/capture";
import { setEmailSender } from "@/lib/email/send";
import { readSession } from "@/lib/auth/session";
import { POST as requestCode } from "./request/route";
import { POST as verifyCode } from "./verify/route";
import { POST as signOut } from "../signout/route";

const email = `route-${randomUUID().slice(0, 8)}@example.com`;
const newHost = `route-new-${randomUUID().slice(0, 8)}@example.com`;
const json = (body: unknown) =>
  new Request("http://occupi.localhost:3000/api", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

afterEach(() => {
  setEmailSender(null);
  vi.unstubAllEnvs();
});
afterAll(async () => {
  await adminDb.otpCode.deleteMany({ where: { identifier: { in: [email, newHost] } } });
  await adminDb.user.deleteMany({ where: { email: { in: [email, newHost] } } });
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("OTP routes", () => {
  it("rejects a malformed request body with 400", async () => {
    expect((await requestCode(json({ email: "nope" }))).status).toBe(400);
    expect((await requestCode(json({}))).status).toBe(400);
    expect((await verifyCode(json({ email }))).status).toBe(400);
  });

  it("clears the session cookie on sign-out", async () => {
    const cookie = (await signOut()).headers.get("set-cookie") ?? "";
    expect(cookie).toContain("occupi_session=;");
    expect(cookie.toLowerCase()).toContain("max-age=0");
  });

  it("signs the user in with an httpOnly session cookie after a correct code", async () => {
    const sender = capturingSender();
    setEmailSender(sender);
    expect((await requestCode(json({ email }))).status).toBe(200);

    const bad = await verifyCode(json({ email, code: "000000" === sender.lastCode() ? "111111" : "000000" }));
    expect(bad.status).toBe(400);
    expect(bad.headers.get("set-cookie")).toBeNull();

    const ok = await verifyCode(json({ email, code: sender.lastCode() }));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ isNewUser: true, organizationSlug: null, platformAdmin: false });

    const cookie = ok.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("occupi_session=");
    expect(cookie.toLowerCase()).toContain("httponly");
    const token = cookie.match(/occupi_session=([^;]+)/)?.[1];
    expect((await readSession(token))?.userId).toBeTruthy();
  });

  it("tells the team once, when the account is created and not on later sign-ins", async () => {
    vi.stubEnv("SIGNUP_ALERT_EMAILS", "team@example.com");
    const sender = capturingSender();
    setEmailSender(sender);
    const signIn = async () => {
      await requestCode(json({ email: newHost }));
      return verifyCode(json({ email: newHost, code: sender.lastCode() }));
    };
    const alerts = () => sender.sent.filter((m) => m.to === "team@example.com");

    expect((await signIn()).status).toBe(200);
    expect(alerts().map((m) => m.subject)).toEqual([`New Occupi account: ${newHost}`]);

    expect((await signIn()).status).toBe(200);
    expect(alerts()).toHaveLength(1);
  });
});
