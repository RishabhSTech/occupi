import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { createSession, readSession } from "@/lib/auth/session";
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
  await adminDb.organization.deleteMany({ where: { slug } });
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
});
