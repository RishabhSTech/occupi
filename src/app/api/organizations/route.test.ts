import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { createSession, readSession } from "@/lib/auth/session";
import { capturingSender } from "@/lib/email/capture";
import { setEmailSender } from "@/lib/email/send";
import { POST } from "./route";

const run = randomUUID().slice(0, 8);
let userId: string;
let token: string;
const slug = `route-${run}`;

const post = (body: unknown, cookie?: string) =>
  new NextRequest("http://occupi.localhost:3000/api/organizations", {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });

beforeAll(async () => {
  userId = (await adminDb.user.create({ data: { email: `route-org-${run}@example.com` } })).id;
  token = await createSession({ userId });
});

afterAll(async () => {
  await adminDb.organization.deleteMany({ where: { slug: { in: [slug, `${slug}-b`, `${slug}-c`] } } });
  await adminDb.user.deleteMany({ where: { id: userId } });
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("POST /api/organizations", () => {
  it("requires a session", async () => {
    expect((await POST(post({ name: "X", slug }))).status).toBe(401);
    expect((await POST(post({ name: "X", slug }, "occupi_session=garbage"))).status).toBe(401);
  });

  it("rejects an invalid body and invalid slugs with 400", async () => {
    const cookie = `occupi_session=${token}`;
    expect((await POST(post({ name: "X" }, cookie))).status).toBe(400);
    expect((await POST(post({ name: "X", slug: "admin" }, cookie))).status).toBe(400);
  });

  it("creates the organization and switches the session to it", async () => {
    const res = await POST(post({ name: "Route Stays", slug }, `occupi_session=${token}`));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ slug });
    const org = await adminDb.organization.findUniqueOrThrow({ where: { slug } });
    const newToken = res.headers.get("set-cookie")?.match(/occupi_session=([^;]+)/)?.[1];
    expect(await readSession(newToken)).toEqual({ userId, activeOrganizationId: org.id });
  });

  it("answers 409 when the address is taken", async () => {
    const res = await POST(post({ name: "Again", slug }, `occupi_session=${token}`));
    expect(res.status).toBe(409);
  });

  it("signs the host up even when the alert to the team cannot be sent", async () => {
    vi.stubEnv("SIGNUP_ALERT_EMAILS", "team@example.com");
    const send = vi.fn().mockRejectedValue(new Error("mail server down"));
    setEmailSender({ send });
    const res = await POST(post({ name: "Second Stays", slug: `${slug}-b` }, `occupi_session=${token}`));
    expect(res.status).toBe(201);
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    setEmailSender(null);
    vi.unstubAllEnvs();
  });

  it("tells the team about a new business, and nothing when none is made", async () => {
    vi.stubEnv("SIGNUP_ALERT_EMAILS", "team@example.com");
    const sender = capturingSender();
    setEmailSender(sender);
    await POST(post({ name: "Again", slug }, `occupi_session=${token}`)); // taken
    await POST(post({ name: "Third Stays", slug: `${slug}-c` }, `occupi_session=${token}`));
    await vi.waitFor(() => expect(sender.sent).toHaveLength(1));
    expect(sender.sent[0].subject).toBe("New Occupi business: Third Stays");
    expect(sender.sent[0].text).toContain(`Email: route-org-${run}@example.com`);
    expect(sender.sent[0].text).toContain(`/s/${slug}-c`);
    setEmailSender(null);
    vi.unstubAllEnvs();
  });
});

