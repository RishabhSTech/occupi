import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createSession, readSession, SESSION_COOKIE } from "@/lib/auth/session";
import { adminDb, db } from "@/lib/db/client";
import { POST as setRoute } from "./route";
import { POST as signIn } from "./signin/route";

const email = `pwr-${randomUUID().slice(0, 8)}@example.com`;
const post = async (body: unknown, token?: string, type = "application/json") =>
  new Request("http://occupi.localhost:3000/api/auth/password", {
    method: "POST",
    headers: { "content-type": type, ...(token ? { cookie: `${SESSION_COOKIE}=${token}` } : {}) },
    body: JSON.stringify(body),
  });
const { NextRequest } = await import("next/server");
const set = async (body: unknown, token?: string, type?: string) => setRoute(new NextRequest(await post(body, token, type)));

afterAll(async () => {
  await adminDb.user.deleteMany({ where: { email } });
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("password routes", () => {
  it("sets a password straight after an emailed code, then signs in with it", async () => {
    const u = await adminDb.user.create({ data: { email } });
    const fromCode = await createSession({ userId: u.id, emailVerified: true });
    expect((await set({ password: "first password" })).status).toBe(401);
    expect((await set({ password: "short" }, fromCode)).status).toBe(400);
    expect((await set({ password: "first password" }, fromCode, "text/plain")).status).toBe(415);
    expect((await set({ password: "first password" }, fromCode)).status).toBe(200);

    expect((await signIn(await post({ email, password: "wrong password" }))).status).toBe(400);
    const ok = await signIn(await post({ email, password: "first password" }));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ organizationSlug: null, platformAdmin: false });
    const token = ok.headers.get("set-cookie")!.match(/occupi_session=([^;]+)/)![1];
    expect((await readSession(token))?.userId).toBe(u.id);

    // A password sign-in, or an old code sign-in, cannot change it without the current one.
    const stale = await createSession({ userId: u.id, emailVerified: true }, { now: new Date(Date.now() - 20 * 60_000) });
    for (const t of [token, stale]) {
      expect((await set({ password: "stolen password" }, t)).status).toBe(403);
      expect((await set({ password: "stolen password", currentPassword: "wrong password" }, t)).status).toBe(403);
    }
    expect((await set({ password: "second password", currentPassword: "first password" }, token)).status).toBe(200);
  });
  it("rejects a malformed sign-in body", async () => {
    expect((await signIn(await post({ email }))).status).toBe(400);
  });
});
