import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import { adminDb, db } from "@/lib/db/client";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { GET } from "@/app/api/organizations/slug-check/route";
import { checkSlug } from "./slug-check";

let org: TestOrg;
beforeAll(async () => {
  org = await makeOrg(["OWNER"]);
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("checkSlug", () => {
  it("says available, taken (any case), reserved or invalid", async () => {
    expect(await checkSlug("brand-new-stays-xyz")).toEqual({ status: "AVAILABLE", slug: "brand-new-stays-xyz" });
    expect(await checkSlug(org.slug.toUpperCase())).toEqual({ status: "TAKEN", slug: org.slug });
    expect(await checkSlug("admin")).toEqual({ status: "RESERVED", slug: "admin" });
    for (const bad of ["a", "", "!!", "  "]) expect((await checkSlug(bad)).status).toBe("INVALID");
  });
  it("normalises spaces and accents instead of rejecting them", async () => {
    expect(await checkSlug("Café Sunrise Stays")).toEqual({ status: "AVAILABLE", slug: "cafe-sunrise-stays" });
  });
});

describe("GET /api/organizations/slug-check", () => {
  const req = async (userId: string | null, slug: string) =>
    new NextRequest(`http://localhost:3000/api/organizations/slug-check?slug=${encodeURIComponent(slug)}`, {
      headers: userId ? { cookie: `${SESSION_COOKIE}=${await createSession({ userId })}` } : {},
    });
  it("is 401 signed out and returns only status and slug", async () => {
    expect((await GET(await req(null, "x-stays"))).status).toBe(401);
    const res = await GET(await req(org.actor("OWNER").userId, org.slug));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "TAKEN", slug: org.slug });
  });
  it("is rate limited to 30 requests a minute per user", async () => {
    const user = org.actor("OWNER").userId;
    let last = 200;
    for (let i = 0; i < 31; i++) last = (await GET(await req(user, `probe-${i}-stays`))).status;
    expect(last).toBe(429);
  });
});
