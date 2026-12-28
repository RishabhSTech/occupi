import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { apiRequest, cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { POST as publicPOST } from "@/app/api/public/enquiry/route";
import { GET as listGET } from "./route";
import { PATCH as patchPATCH } from "./[id]/route";

let a: TestOrg;
let b: TestOrg;
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const post = (slug: string | null, body: unknown, ip = "2.2.2.2") =>
  new NextRequest("http://localhost:3000/api/public/enquiry", {
    method: "POST",
    headers: { "x-forwarded-for": ip, ...(slug ? { "x-org-slug": slug } : {}) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const valid = (over: Record<string, unknown> = {}) => ({ propertySlug: "route-enq", name: "Guest One", phone: "+91 98765 00000", checkIn: day(40), checkOut: day(42), guests: 2, ...over });

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
  await adminDb.property.create({ data: { organizationId: a.organizationId, slug: "route-enq", name: "Route Enq", status: "ACTIVE", maxGuests: 3, basePrice: 1000 } });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("public enquiry route", () => {
  it("stores a valid enquiry and answers 200", async () => {
    expect((await publicPOST(post(a.slug, valid()))).status).toBe(200);
    expect(await adminDb.enquiry.count({ where: { organizationId: a.organizationId } })).toBe(1);
  });
  it("answers 200 to a duplicate without storing it twice", async () => {
    expect((await publicPOST(post(a.slug, valid()))).status).toBe(200);
    expect(await adminDb.enquiry.count({ where: { organizationId: a.organizationId } })).toBe(1);
  });
  it("rejects oversized, malformed and invalid bodies and unknown hosts", async () => {
    expect((await publicPOST(post(a.slug, valid({ message: "x".repeat(9000) })))).status).toBe(413);
    expect((await publicPOST(post(a.slug, "not json"))).status).toBe(400);
    expect((await publicPOST(post(a.slug, "[1,2]"))).status).toBe(400);
    expect((await publicPOST(post(a.slug, valid({ guests: 0, phone: "+91 98765 00001" })))).status).toBe(400);
    expect((await publicPOST(post("no-such-org", valid()))).status).toBe(404);
    expect((await publicPOST(post(null, valid()))).status).toBe(404);
    expect((await publicPOST(post(b.slug, valid({ phone: "+91 98765 00002" })))).status).toBe(404);
  });
});

describe("enquiry inbox routes", () => {
  it("is 401 anonymous, 403 for non-members and the portal, and shows only the organization's own", async () => {
    expect((await listGET(await apiRequest(a, null, "/api/enquiries"))).status).toBe(401);
    expect((await listGET(await apiRequest(a, b.actor("OWNER"), "/api/enquiries"))).status).toBe(403);
    expect((await listGET(await apiRequest(a, a.actor("OWNER_PORTAL"), "/api/enquiries"))).status).toBe(403);
    const mine = await (await listGET(await apiRequest(a, a.actor("STAFF"), "/api/enquiries"))).json();
    expect(mine.enquiries).toHaveLength(1);
    expect((await (await listGET(await apiRequest(b, b.actor("OWNER"), "/api/enquiries"))).json()).enquiries).toEqual([]);
  });
  it("marks handled for staff and refuses other organizations", async () => {
    const id = (await adminDb.enquiry.findFirstOrThrow({ where: { organizationId: a.organizationId } })).id;
    const ctx = { params: Promise.resolve({ id }) };
    expect((await patchPATCH(await apiRequest(b, b.actor("OWNER"), `/api/enquiries/${id}`, { method: "PATCH", body: { status: "HANDLED" } }), ctx)).status).toBe(404);
    expect((await patchPATCH(await apiRequest(a, a.actor("STAFF"), `/api/enquiries/${id}`, { method: "PATCH", body: { status: "HANDLED" } }), ctx)).status).toBe(200);
    expect((await adminDb.enquiry.findUniqueOrThrow({ where: { id } })).status).toBe("HANDLED");
  });
});
