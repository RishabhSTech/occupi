import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { createProperty } from "@/lib/property/properties";
import { apiRequest, cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { GET } from "./route";

let a: TestOrg;
let b: TestOrg;
let propertyId: string;

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
  const p = await createProperty(a.actor("OWNER"), { name: "Quote Villa", city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 10_000 });
  if (!p.ok) throw new Error("setup");
  propertyId = p.property.id;
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

const get = async (org: TestOrg, role: "OWNER" | "OWNER_PORTAL", qs: string) =>
  GET(await apiRequest(org, org.actor(role), `/api/quote?${qs}`));

describe("GET /api/quote", () => {
  it("prices a stay for any member", async () => {
    const res = await get(a, "OWNER_PORTAL", `propertyId=${propertyId}&checkIn=2027-01-10&checkOut=2027-01-12`);
    expect(res.status).toBe(200);
    expect((await res.json()).quote).toMatchObject({ nightCount: 2, subtotal: 20_000, total: 22_400 });
  });

  it("rejects bad dates (400) and hides other organizations' properties (404)", async () => {
    expect((await get(a, "OWNER", `propertyId=${propertyId}&checkIn=2027-01-12&checkOut=2027-01-12`)).status).toBe(400);
    expect((await get(b, "OWNER", `propertyId=${propertyId}&checkIn=2027-01-10&checkOut=2027-01-12`)).status).toBe(404);
  });
});
