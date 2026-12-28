import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { parseISODate as d } from "@/lib/dates";
import { ForbiddenError } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { addUnit, createProperty } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { findAvailableUnitId, getBlockedDates, isPropertyAvailable } from "./availability";
import { blockDates, unblockDates } from "./blocks";

let a: TestOrg;
let b: TestOrg;
let oneUnit: string; // property with one unit
let twoUnits: string; // property with two units
let foreign: string; // property of org b
let guestId: string;
const unitSpec = { name: "Second", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1 };
const base = { city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 5000 };

async function unitIds(propertyId: string) {
  return (await adminDb.unit.findMany({ where: { propertyId }, orderBy: { createdAt: "asc" } })).map((u) => u.id);
}
async function take(unitId: string, date: string, organizationId = a.organizationId) {
  await adminDb.inventoryNight.create({ data: { organizationId, unitId, date: d(date) } });
}

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg();
  const p1 = await createProperty(a.actor("OWNER"), { ...base, name: "One Unit Home" });
  const p2 = await createProperty(a.actor("OWNER"), { ...base, name: "Two Unit Home" });
  const p3 = await createProperty(b.actor("OWNER"), { ...base, name: "Foreign Home" });
  if (!p1.ok || !p2.ok || !p3.ok) throw new Error("setup");
  [oneUnit, twoUnits, foreign] = [p1.property.id, p2.property.id, p3.property.id];
  await addUnit(a.actor("OWNER"), twoUnits, unitSpec);
  guestId = (await adminDb.guest.create({ data: { organizationId: a.organizationId, name: "G" } })).id;
});

afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("availability", () => {
  it("is available when nothing is taken, and not once the only unit is taken", async () => {
    expect(await isPropertyAvailable(a.actor("STAFF"), oneUnit, d("2027-03-01"), d("2027-03-04"))).toBe(true);
    const [u] = await unitIds(oneUnit);
    await take(u, "2027-03-02");
    expect(await isPropertyAvailable(a.actor("STAFF"), oneUnit, d("2027-03-01"), d("2027-03-04"))).toBe(false);
    // check-out day itself is not a night: a stay ending on the 2nd is fine
    expect(await isPropertyAvailable(a.actor("STAFF"), oneUnit, d("2027-03-01"), d("2027-03-02"))).toBe(true);
  });

  it("stays available while one of two units is free", async () => {
    const [u1] = await unitIds(twoUnits);
    await take(u1, "2027-04-02");
    expect(await isPropertyAvailable(a.actor("STAFF"), twoUnits, d("2027-04-01"), d("2027-04-04"))).toBe(true);
    const free = await withTenant(a.actor("STAFF"), (tx) =>
      findAvailableUnitId(tx, twoUnits, d("2027-04-01"), d("2027-04-04")),
    );
    expect(free).not.toBe(u1);
    expect(free).not.toBeNull();
  });

  it("lists only dates where every unit is taken", async () => {
    const [u1, u2] = await unitIds(twoUnits);
    await take(u2, "2027-04-03");
    await take(u1, "2027-04-03");
    expect(await getBlockedDates(a.actor("STAFF"), twoUnits, d("2027-04-01"), d("2027-04-05"))).toEqual(["2027-04-03"]);
  });

  it("returns no unit for an empty range or a property without units", async () => {
    expect(await withTenant(a.actor("STAFF"), (tx) => findAvailableUnitId(tx, oneUnit, d("2027-05-02"), d("2027-05-02")))).toBeNull();
  });
});

describe("manual blocks", () => {
  it("blocks a property for a range, then reports it unavailable", async () => {
    const res = await blockDates(a.actor("STAFF"), { propertyId: twoUnits, from: d("2027-06-01"), to: d("2027-06-04"), reason: "Maintenance" });
    expect(res).toEqual({ ok: true, nights: 6 }); // 3 nights x 2 units
    expect(await isPropertyAvailable(a.actor("STAFF"), twoUnits, d("2027-06-02"), d("2027-06-03"))).toBe(false);
  });

  it("is all-or-none when a night is already taken", async () => {
    const [u] = await unitIds(oneUnit);
    await take(u, "2027-07-02");
    const res = await blockDates(a.actor("OWNER"), { propertyId: oneUnit, from: d("2027-07-01"), to: d("2027-07-04"), reason: "x" });
    expect(res).toEqual({ ok: false, reason: "CONFLICT" });
    const rows = await adminDb.inventoryNight.count({ where: { unitId: u, date: { gte: d("2027-07-01"), lt: d("2027-07-04") } } });
    expect(rows).toBe(1);
  });

  it("rejects empty or reversed ranges", async () => {
    expect(await blockDates(a.actor("OWNER"), { propertyId: oneUnit, from: d("2027-08-05"), to: d("2027-08-05"), reason: "x" })).toEqual({ ok: false, reason: "INVALID_RANGE" });
    expect(await blockDates(a.actor("OWNER"), { propertyId: oneUnit, from: d("2027-08-06"), to: d("2027-08-05"), reason: "x" })).toEqual({ ok: false, reason: "INVALID_RANGE" });
  });

  it("rejects an absurdly long block as an invalid range", async () => {
    expect(await blockDates(a.actor("OWNER"), { propertyId: oneUnit, from: d("2027-01-01"), to: d("9999-12-31"), reason: "x" })).toEqual({ ok: false, reason: "INVALID_RANGE" });
  });

  it("treats another organization's property as not found", async () => {
    expect(await blockDates(a.actor("OWNER"), { propertyId: foreign, from: d("2027-08-01"), to: d("2027-08-03"), reason: "x" })).toEqual({ ok: false, reason: "NOT_FOUND" });
  });

  it("unblocks manual blocks but never a reservation's nights", async () => {
    const [u] = await unitIds(oneUnit);
    await blockDates(a.actor("OWNER"), { propertyId: oneUnit, from: d("2027-09-01"), to: d("2027-09-03"), reason: "Family" });
    const res = await adminDb.reservation.create({
      data: {
        organizationId: a.organizationId, propertyId: oneUnit, unitId: u, guestId, code: "UNB1",
        checkIn: d("2027-09-03"), checkOut: d("2027-09-04"), adults: 1, nights: 1,
      },
    });
    await adminDb.inventoryNight.create({ data: { organizationId: a.organizationId, unitId: u, date: d("2027-09-03"), reservationId: res.id } });
    const out = await unblockDates(a.actor("OWNER"), { propertyId: oneUnit, from: d("2027-09-01"), to: d("2027-09-04") });
    expect(out).toEqual({ removed: 2 });
    expect(await adminDb.inventoryNight.count({ where: { reservationId: res.id } })).toBe(1);
  });

  it("lets staff block but not read-only owners", async () => {
    await expect(blockDates(a.actor("OWNER_PORTAL"), { propertyId: oneUnit, from: d("2027-10-01"), to: d("2027-10-02"), reason: "x" })).rejects.toThrow(ForbiddenError);
    const ok = await blockDates(a.actor("STAFF"), { propertyId: oneUnit, from: d("2027-10-01"), to: d("2027-10-02"), reason: "x" });
    expect(ok.ok).toBe(true);
  });
});
