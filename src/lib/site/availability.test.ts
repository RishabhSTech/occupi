import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createReservation } from "@/lib/booking/reservations";
import { parseISODate as d } from "@/lib/dates";
import { adminDb, db } from "@/lib/db/client";
import { createProperty, setPropertyStatus } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { publicBlockedDates, publicQuote } from "./availability";

const NOW = new Date("2027-01-05T10:00:00Z");
let a: TestOrg;
let b: TestOrg;
let propA: string;

async function live(org: TestOrg, name: string) {
  const res = await createProperty(org.actor("OWNER"), { name, city: "Indore", state: "MP", maxGuests: 3, bedrooms: 1, bathrooms: 1, beds: 1, basePrice: 4000, cleaningFee: 500 });
  if (!res.ok) throw new Error("setup");
  await setPropertyStatus(org.actor("OWNER"), res.property.id, "ACTIVE");
  return res.property;
}
beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
  const pa = await live(a, "Quote Home A");
  propA = pa.id;
  await live(b, "Quote Home B");
  await createReservation(a.actor("OWNER"), { propertyId: pa.id, checkIn: d("2027-03-10"), checkOut: d("2027-03-12"), adults: 2, guest: { name: "Secret Guest", email: "secret@guest.test" } });
  await createReservation(b.actor("OWNER"), { propertyId: (await adminDb.property.findFirstOrThrow({ where: { organizationId: b.organizationId } })).id, checkIn: d("2027-04-01"), checkOut: d("2027-04-03"), adults: 2, guest: { name: "B Guest" } });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("publicBlockedDates", () => {
  it("returns only the dates taken on this organization's property", async () => {
    const res = await publicBlockedDates(a.organizationId, "quote-home-a", "2027-03-01", "2027-04-30");
    expect(res).toEqual({ ok: true, data: ["2027-03-10", "2027-03-11"] });
    expect(JSON.stringify(res)).not.toMatch(/Secret|guest/i);
  });
  it("is not found for another organization's, unknown and hidden properties", async () => {
    expect(await publicBlockedDates(a.organizationId, "quote-home-b", "2027-03-01", "2027-04-30")).toEqual({ ok: false, reason: "NOT_FOUND" });
    expect(await publicBlockedDates(a.organizationId, "nope", "2027-03-01", "2027-04-30")).toEqual({ ok: false, reason: "NOT_FOUND" });
    await adminDb.property.update({ where: { id: propA }, data: { status: "DRAFT" } });
    expect(await publicBlockedDates(a.organizationId, "quote-home-a", "2027-03-01", "2027-04-30")).toEqual({ ok: false, reason: "NOT_FOUND" });
    await adminDb.property.update({ where: { id: propA }, data: { status: "ACTIVE" } });
  });
  it("rejects malformed and oversized ranges", async () => {
    for (const [f, t] of [["2027-3-1", "2027-04-01"], ["2027-02-30", "2027-03-01"], ["2027-04-01", "2027-03-01"], ["2027-01-01", "2028-06-01"]]) {
      expect(await publicBlockedDates(a.organizationId, "quote-home-a", f, t)).toEqual({ ok: false, reason: "INVALID" });
    }
  });
});

describe("publicQuote", () => {
  it("quotes free dates with exactly the totals a guest sees", async () => {
    const res = await publicQuote(a.organizationId, "quote-home-a", "2027-03-20", "2027-03-22", 2, NOW);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(Object.keys(res.data).sort()).toEqual(["available", "averageNightlyRate", "cleaningFee", "discount", "nightCount", "subtotal", "taxes", "total"]);
    expect(res.data).toMatchObject({ available: true, nightCount: 2, subtotal: 8000, cleaningFee: 500 });
  });
  it("says unavailable without a reason when the dates are taken", async () => {
    const res = await publicQuote(a.organizationId, "quote-home-a", "2027-03-10", "2027-03-13", 2, NOW);
    expect(res).toMatchObject({ ok: true, data: { available: false } });
  });
  it("rejects bad stays: reversed, past, too long, too many guests, zero guests", async () => {
    const bad: [string, string, number][] = [
      ["2027-03-22", "2027-03-20", 2], ["2027-03-22", "2027-03-22", 2], ["2027-01-01", "2027-01-03", 2], ["2027-03-01", "2028-06-01", 2], ["2027-03-20", "2027-03-22", 4], ["2027-03-20", "2027-03-22", 0], ["2027-03-20", "2027-03-22", 1.5],
    ];
    for (const [i, o, g] of bad) expect(await publicQuote(a.organizationId, "quote-home-a", i, o, g, NOW)).toEqual({ ok: false, reason: "INVALID" });
  });
  it("cannot quote another organization's property", async () => {
    expect(await publicQuote(a.organizationId, "quote-home-b", "2027-03-20", "2027-03-22", 2, NOW)).toEqual({ ok: false, reason: "NOT_FOUND" });
  });
});
