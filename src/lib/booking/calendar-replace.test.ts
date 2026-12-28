import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { parseISODate as d } from "@/lib/dates";
import { addFeed, syncFeed } from "@/lib/ical/feeds";
import { addUnit, createProperty, setPropertyStatus } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { blockDates, unblockDates } from "./blocks";
import { cancelReservation, createReservation, InventoryConflictError, updateReservationDates } from "./reservations";

let a: TestOrg;
const base = { city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 10_000 };
const NOW = new Date("2027-01-01T08:00:00Z");
const ics = (s: string, e: string) =>
  `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:x\r\nDTSTART;VALUE=DATE:${s}\r\nDTEND;VALUE=DATE:${e}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;

async function setup(name: string, source: "AIRBNB" | "BOOKING_COM" = "AIRBNB") {
  const res = await createProperty(a.actor("OWNER"), { ...base, name });
  if (!res.ok) throw new Error("setup");
  await setPropertyStatus(a.actor("OWNER"), res.property.id, "ACTIVE");
  const unit = await adminDb.unit.findFirstOrThrow({ where: { propertyId: res.property.id } });
  const feed = await addFeed(a.actor("OWNER"), { unitId: unit.id, source, url: "https://example.com/x.ics" });
  return { propertyId: res.property.id, unitId: unit.id, feedId: feed.id };
}
const sync = (feedId: string, text: string) => syncFeed({ organizationId: a.organizationId, feedId }, { fetchText: async () => text, now: NOW });
const stay = (propertyId: string, i: string, o: string, extra: object = {}) => ({
  propertyId, checkIn: d(i), checkOut: d(o), adults: 2, source: "AIRBNB" as const, guest: { name: "Ota Guest" }, ...extra,
});
const nightsOf = (unitId: string) => adminDb.inventoryNight.findMany({ where: { unitId }, orderBy: { date: "asc" } });

beforeAll(async () => {
  a = await makeOrg();
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("email bookings replace their own OTA's calendar blocks", () => {
  it("replaces blocks from the same OTA's feed when asked", async () => {
    const s = await setup("Replace Home");
    await sync(s.feedId, ics("20270310", "20270312"));
    const r = await createReservation(a.actor("OWNER"), { ...stay(s.propertyId, "2027-03-10", "2027-03-12"), replaceCalendarBlocks: true });
    const nights = await nightsOf(s.unitId);
    expect(nights).toHaveLength(2);
    expect(nights.every((n) => n.reservationId === r.id && n.feedId === null)).toBe(true);
  });

  it("still conflicts without the option, for another OTA's block, and for a manual block", async () => {
    const s = await setup("Replace Refuse Home");
    await sync(s.feedId, ics("20270310", "20270312"));
    await expect(createReservation(a.actor("OWNER"), stay(s.propertyId, "2027-03-10", "2027-03-12"))).rejects.toBeInstanceOf(InventoryConflictError);
    await expect(
      createReservation(a.actor("OWNER"), { ...stay(s.propertyId, "2027-03-10", "2027-03-12", { source: "BOOKING_COM" }), replaceCalendarBlocks: true }),
    ).rejects.toBeInstanceOf(InventoryConflictError);
    expect(await nightsOf(s.unitId)).toHaveLength(2);
    await blockDates(a.actor("OWNER"), { propertyId: s.propertyId, from: d("2027-04-01"), to: d("2027-04-02"), reason: "manual" });
    await expect(
      createReservation(a.actor("OWNER"), { ...stay(s.propertyId, "2027-04-01", "2027-04-02"), replaceCalendarBlocks: true }),
    ).rejects.toBeInstanceOf(InventoryConflictError);
  });

  it("is not undone by the next identical sync, and re-blocks after a cancel while the OTA still lists the dates", async () => {
    const s = await setup("Replace Sync Home");
    await sync(s.feedId, ics("20270310", "20270312"));
    const r = await createReservation(a.actor("OWNER"), { ...stay(s.propertyId, "2027-03-10", "2027-03-12"), replaceCalendarBlocks: true });
    expect(await sync(s.feedId, ics("20270310", "20270312"))).toMatchObject({ ok: true, added: 0, conflicts: 0 });
    expect((await nightsOf(s.unitId)).every((n) => n.reservationId === r.id)).toBe(true);
    await cancelReservation(a.actor("OWNER"), r.id);
    expect(await sync(s.feedId, ics("20270310", "20270312"))).toMatchObject({ ok: true, added: 2 });
  });

  it("moves dates and replaces blocks only inside the new range", async () => {
    const s = await setup("Replace Move Home");
    await sync(s.feedId, ics("20270320", "20270324"));
    const r = await createReservation(a.actor("OWNER"), stay(s.propertyId, "2027-03-01", "2027-03-03"));
    await expect(updateReservationDates(a.actor("OWNER"), r.id, d("2027-03-20"), d("2027-03-22"))).rejects.toBeInstanceOf(InventoryConflictError);
    await updateReservationDates(a.actor("OWNER"), r.id, d("2027-03-20"), d("2027-03-22"), { replaceCalendarBlocks: true });
    const nights = await nightsOf(s.unitId);
    expect(nights.filter((n) => n.reservationId === r.id)).toHaveLength(2);
    expect(nights.filter((n) => n.feedId)).toHaveLength(2);
  });

  it("books the unit whose feed holds the dates when a property has several units", async () => {
    const s = await setup("Replace Multi Home");
    const second = await addUnit(a.actor("OWNER"), s.propertyId, { name: "Second", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1 });
    const unit2 = second.id;
    const feed2 = await addFeed(a.actor("OWNER"), { unitId: unit2, source: "AIRBNB", url: "https://example.com/two.ics" });
    await sync(feed2.id, ics("20270410", "20270412"));
    const r = await createReservation(a.actor("OWNER"), { ...stay(s.propertyId, "2027-04-10", "2027-04-12"), replaceCalendarBlocks: true });
    expect(r.unitId).toBe(unit2);
  });
});

describe("manual unblock", () => {
  it("does not remove blocks that came from a calendar feed", async () => {
    const s = await setup("Unblock Home");
    await sync(s.feedId, ics("20270510", "20270512"));
    await blockDates(a.actor("OWNER"), { propertyId: s.propertyId, from: d("2027-05-20"), to: d("2027-05-21"), reason: "manual" });
    const res = await unblockDates(a.actor("OWNER"), { propertyId: s.propertyId, from: d("2027-05-01"), to: d("2027-06-01") });
    expect(res.removed).toBe(1);
    expect((await nightsOf(s.unitId)).filter((n) => n.feedId)).toHaveLength(2);
  });
});
