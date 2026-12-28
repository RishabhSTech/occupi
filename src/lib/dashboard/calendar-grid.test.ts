import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { parseISODate as d } from "@/lib/dates";
import { createReservation } from "@/lib/booking/reservations";
import { cleanupFixtures, makeOrg, seedProperty, type TestOrg } from "@/lib/testing/fixtures";
import { getCalendarGrid } from "./calendar-grid";

let a: TestOrg;
let b: TestOrg;
let unitId: string;
let propertyId: string;
beforeAll(async () => {
  a = await makeOrg(["OWNER", "STAFF"]);
  b = await makeOrg(["OWNER"]);
  ({ propertyId, unitId } = await seedProperty(a.organizationId, "Home One", { active: true, basePrice: 7000 }));
  const other = await seedProperty(b.organizationId, "Other Home", { active: true });
  await createReservation(b.actor("OWNER"), { propertyId: other.propertyId, checkIn: d("2031-05-02"), checkOut: d("2031-05-04"), adults: 2, guest: { name: "Other" } });
  await createReservation(a.actor("OWNER"), { propertyId, checkIn: d("2031-05-02"), checkOut: d("2031-05-04"), adults: 2, guest: { name: "Asha Verma", email: "asha@example.com", phone: "9876543210" } });
  await adminDb.inventoryNight.create({ data: { organizationId: a.organizationId, unitId, date: d("2031-05-06"), blockReason: "Repairs" } });
  const feed = await adminDb.calendarFeed.create({ data: { organizationId: a.organizationId, unitId, source: "AIRBNB", urlEncrypted: "x" } });
  await adminDb.inventoryNight.create({ data: { organizationId: a.organizationId, unitId, date: d("2031-05-07"), feedId: feed.id } });
  await adminDb.dailyRate.create({ data: { organizationId: a.organizationId, propertyId, date: d("2031-05-08"), price: 9000 } });
  const sample = await seedProperty(a.organizationId, "Sample Villa", { active: true });
  await adminDb.property.update({ where: { id: sample.propertyId }, data: { isSample: true } });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("getCalendarGrid", () => {
  it("shows booked, blocked, iCal and free nights per unit", async () => {
    const g = await getCalendarGrid(a.actor("OWNER"), { from: "2031-05-01", days: 10 });
    expect(g.days).toHaveLength(10);
    expect(g.rows).toHaveLength(1);
    const cell = (date: string) => g.rows[0].cells.find((c) => c.date === date)!;
    expect(cell("2031-05-02")).toMatchObject({ state: "BOOKED", source: "DIRECT", label: "Asha" });
    expect(cell("2031-05-02").reservationId).toBeTruthy();
    expect(cell("2031-05-04")).toMatchObject({ state: "FREE" });
    expect(cell("2031-05-06")).toMatchObject({ state: "BLOCKED", label: "Repairs" });
    expect(cell("2031-05-07")).toMatchObject({ state: "BLOCKED", source: "ICAL", label: "AIRBNB" });
    expect(cell("2031-05-01").price).toBe(7000);
    expect(cell("2031-05-08").price).toBe(9000);
  });
  it("never exposes guest contact details, other organizations or sample data", async () => {
    const g = await getCalendarGrid(a.actor("OWNER"), { from: "2031-05-01", days: 10 });
    const text = JSON.stringify(g);
    expect(text).not.toContain("asha@example.com");
    expect(text).not.toContain("9876543210");
    expect(text).not.toContain("Verma");
    expect(text).not.toContain("Other Home");
    expect(text).not.toContain("Sample Villa");
  });
  it("is readable by every role and validates its input", async () => {
    expect((await getCalendarGrid(a.actor("STAFF"), { from: "2031-05-01", days: 3 })).rows).toHaveLength(1);
    await expect(getCalendarGrid(a.actor("OWNER"), { from: "2031-05-01", days: 63 })).rejects.toThrow(/days/i);
    await expect(getCalendarGrid(a.actor("OWNER"), { from: "2031-02-31", days: 5 })).rejects.toThrow(/date/i);
    await expect(getCalendarGrid(a.actor("OWNER"), { from: "2031-05-01", days: 0 })).rejects.toThrow(/days/i);
  });
});
