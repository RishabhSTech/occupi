import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { parseISODate as d } from "@/lib/dates";
import { createReservation } from "@/lib/booking/reservations";
import { cancelReservation } from "@/lib/booking/reservations";
import { cleanupFixtures, makeOrg, seedProperty, type TestOrg } from "@/lib/testing/fixtures";
import { getToday } from "./today";

let a: TestOrg;
let b: TestOrg;
let propertyId: string;
let unitId: string;
const NOW = new Date("2031-03-10T19:00:00Z"); // 00:30 on 11 March in India
const stay = (name: string, checkIn: string, checkOut: string, pid = propertyId, org = a) =>
  createReservation(org.actor("OWNER"), { propertyId: pid, checkIn: d(checkIn), checkOut: d(checkOut), adults: 2, guest: { name } });

beforeAll(async () => {
  a = await makeOrg(["OWNER", "STAFF", "OWNER_PORTAL"]);
  b = await makeOrg(["OWNER"]);
  ({ propertyId, unitId } = await seedProperty(a.organizationId, "Home One", { active: true }));
  const other = await seedProperty(b.organizationId, "Other Home", { active: true });
  await stay("Other Org Guest", "2031-03-11", "2031-03-13", other.propertyId, b);
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("getToday", () => {
  it("uses the India day, so a 00:30 IST arrival is today's", async () => {
    await stay("Arriving Asha", "2031-03-11", "2031-03-12");
    const t = await getToday(a.actor("OWNER"), NOW);
    expect(t.date).toBe("2031-03-11");
    expect(t.arrivals.map((s) => s.guestName)).toEqual(["Arriving Asha"]);
    expect(t.arrivals[0]).toMatchObject({ propertyName: "Home One", checkIn: "2031-03-11", checkOut: "2031-03-12", guests: 2, source: "DIRECT" });
  });
  it("separates departures and in-house guests", async () => {
    await stay("Leaving Lena", "2031-03-09", "2031-03-11", await newUnitProperty("Home Two"));
    await stay("Staying Sam", "2031-03-09", "2031-03-13", await newUnitProperty("Home Three"));
    const t = await getToday(a.actor("OWNER"), NOW);
    expect(t.departures.map((s) => s.guestName)).toEqual(["Leaving Lena"]);
    expect(t.inHouse.map((s) => s.guestName)).toEqual(["Staying Sam"]);
    expect(t.arrivals.map((s) => s.guestName)).not.toContain("Staying Sam");
  });
  it("leaves out cancelled stays, sample properties and other organizations", async () => {
    const r = await stay("Cancelled Cara", "2031-03-11", "2031-03-12", await newUnitProperty("Home Four"));
    await cancelReservation(a.actor("OWNER"), r.id);
    const sampleProp = await newUnitProperty("Sample Villa");
    await stay("Sample Guest", "2031-03-11", "2031-03-12", sampleProp);
    await adminDb.property.update({ where: { id: sampleProp }, data: { isSample: true } });
    const names = (await getToday(a.actor("OWNER"), NOW)).arrivals.map((s) => s.guestName);
    expect(names).not.toContain("Cancelled Cara");
    expect(names).not.toContain("Sample Guest");
    expect(names).not.toContain("Other Org Guest");
  });
  it("counts occupied units for seven days starting today", async () => {
    const t = await getToday(a.actor("OWNER"), NOW);
    expect(t.weekOccupancy).toHaveLength(7);
    expect(t.weekOccupancy[0].date).toBe("2031-03-11");
    expect(t.weekOccupancy[0].occupiedUnits).toBeGreaterThanOrEqual(2);
    expect(t.weekOccupancy.every((w) => w.occupiedUnits <= w.totalUnits)).toBe(true);
    expect(t.weekOccupancy[6].date).toBe("2031-03-17");
  });
  it("counts new enquiries and works for read-only roles", async () => {
    await adminDb.enquiry.create({ data: { organizationId: a.organizationId, propertyId, guestName: "Nina", guestPhone: "9876543210", checkIn: d("2031-04-01"), checkOut: d("2031-04-03"), guests: 2 } });
    expect((await getToday(a.actor("OWNER_PORTAL"), NOW)).newEnquiries).toBe(1);
    expect(unitId).toBeTruthy();
  });
});

async function newUnitProperty(name: string) {
  return (await seedProperty(a.organizationId, name, { active: true })).propertyId;
}
