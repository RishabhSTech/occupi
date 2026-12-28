import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/auth/permissions";
import { cancelReservation, createReservation } from "@/lib/booking/reservations";
import { parseISODate as d } from "@/lib/dates";
import { adminDb, db } from "@/lib/db/client";
import { createProperty, setPropertyStatus } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { buildExportFeed, createOrRotateExportToken, getExportUrls, resolveExportToken, revokeExportToken } from "./export";
import { parseIcs } from "./ics";

let a: TestOrg;
const base = { city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 10_000 };
const NOW = new Date("2027-01-01T08:00:00Z");

async function setup(name: string) {
  const res = await createProperty(a.actor("OWNER"), { ...base, name });
  if (!res.ok) throw new Error("setup");
  await setPropertyStatus(a.actor("OWNER"), res.property.id, "ACTIVE");
  const unit = await adminDb.unit.findFirstOrThrow({ where: { propertyId: res.property.id } });
  return { propertyId: res.property.id, unitId: unit.id };
}
const night = (unitId: string, date: string, extra: object) =>
  adminDb.inventoryNight.create({ data: { organizationId: a.organizationId, unitId, date: d(date), ...extra } });
const feedOf = (unitId: string, source: "AIRBNB" | "AGODA") =>
  adminDb.calendarFeed.create({ data: { organizationId: a.organizationId, unitId, source, urlEncrypted: "x" } });
const dates = async (unitId: string, source: "AIRBNB" | "BOOKING_COM" | "AGODA") =>
  parseIcs(await buildExportFeed(a.organizationId, unitId, source, NOW)).map((e) => `${e.start}..${e.end}`);

beforeAll(async () => {
  a = await makeOrg();
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("buildExportFeed", () => {
  it("includes everything except what came from the OTA it is for", async () => {
    const s = await setup("Export Mix Home");
    const direct = await createReservation(a.actor("OWNER"), { propertyId: s.propertyId, checkIn: d("2027-03-01"), checkOut: d("2027-03-03"), adults: 2, guest: { name: "Secret Guest", email: "secret@example.com" } });
    await createReservation(a.actor("OWNER"), { propertyId: s.propertyId, checkIn: d("2027-03-10"), checkOut: d("2027-03-12"), adults: 2, source: "BOOKING_COM", externalReservationId: "BK1", guest: { name: "Bk Guest" } });
    await night(s.unitId, "2027-03-20", { blockReason: "manual" });
    const airbnbFeed = await feedOf(s.unitId, "AIRBNB");
    await night(s.unitId, "2027-03-25", { feedId: airbnbFeed.id, blockReason: "Booked on Airbnb (calendar sync)" });
    const agodaFeed = await feedOf(s.unitId, "AGODA");
    await night(s.unitId, "2027-03-27", { feedId: agodaFeed.id, blockReason: "Booked on Agoda (calendar sync)" });
    expect(direct.code).toBeTruthy();

    const forAirbnb = await dates(s.unitId, "AIRBNB");
    expect(forAirbnb).toContain("2027-03-01..2027-03-03");
    expect(forAirbnb).toContain("2027-03-20..2027-03-21");
    expect(forAirbnb).toContain("2027-03-27..2027-03-28");
    expect(forAirbnb).not.toContain("2027-03-25..2027-03-26");
    const forAgoda = await dates(s.unitId, "AGODA");
    expect(forAgoda).toContain("2027-03-25..2027-03-26");
    expect(forAgoda).not.toContain("2027-03-27..2027-03-28");
  });

  it("leaves out a reservation whose source is the OTA, and includes it for the others", async () => {
    const s = await setup("Export Source Home");
    const guest = await adminDb.guest.create({ data: { organizationId: a.organizationId, name: "Ota Guest" } });
    const r = await adminDb.reservation.create({
      data: { organizationId: a.organizationId, propertyId: s.propertyId, unitId: s.unitId, guestId: guest.id, code: `OC-T${Math.random().toString(36).slice(2, 8)}`, checkIn: d("2027-04-01"), checkOut: d("2027-04-03"), adults: 2, nights: 2, source: "AIRBNB", status: "CONFIRMED" },
    });
    await night(s.unitId, "2027-04-01", { reservationId: r.id });
    await night(s.unitId, "2027-04-02", { reservationId: r.id });
    expect(await dates(s.unitId, "AIRBNB")).toEqual([]);
    expect(await dates(s.unitId, "BOOKING_COM")).toEqual(["2027-04-01..2027-04-03"]);
  });

  it("merges contiguous nights, drops old nights, and exposes no personal data", async () => {
    const s = await setup("Export Merge Home");
    await createReservation(a.actor("OWNER"), { propertyId: s.propertyId, checkIn: d("2027-05-01"), checkOut: d("2027-05-04"), adults: 2, guest: { name: "Private Person", email: "private@example.com", phone: "+919800000000" } });
    await night(s.unitId, "2026-12-01", { blockReason: "old" });
    const text = await buildExportFeed(a.organizationId, s.unitId, "AIRBNB", NOW);
    expect(parseIcs(text).map((e) => `${e.start}..${e.end}`)).toEqual(["2027-05-01..2027-05-04"]);
    for (const secret of ["Private", "private@example.com", "919800000000", "OC-", "Direct"]) expect(text).not.toContain(secret);
  });

  it("stops listing a reservation once it is cancelled", async () => {
    const s = await setup("Export Cancel Home");
    const r = await createReservation(a.actor("OWNER"), { propertyId: s.propertyId, checkIn: d("2027-06-01"), checkOut: d("2027-06-03"), adults: 2, guest: { name: "Cancel Guest" } });
    expect(await dates(s.unitId, "AIRBNB")).toHaveLength(1);
    await cancelReservation(a.actor("OWNER"), r.id);
    expect(await dates(s.unitId, "AIRBNB")).toEqual([]);
  });
});

describe("export tokens", () => {
  it("creates, resolves, rotates and revokes", async () => {
    const s = await setup("Token Home");
    const t1 = await createOrRotateExportToken(a.actor("OWNER"), s.unitId, "AIRBNB");
    expect(t1.token.length).toBeGreaterThanOrEqual(40);
    expect(t1.path).toBe(`/ical/${t1.token}.ics`);
    expect(await resolveExportToken(t1.token)).toEqual({ organizationId: a.organizationId, unitId: s.unitId, source: "AIRBNB" });
    const t2 = await createOrRotateExportToken(a.actor("OWNER"), s.unitId, "AIRBNB");
    expect(t2.token).not.toBe(t1.token);
    expect(await resolveExportToken(t1.token)).toBeNull();
    expect(await resolveExportToken(t2.token)).not.toBeNull();
    const urls = await getExportUrls(a.actor("OWNER"), s.propertyId);
    expect(urls).toEqual([expect.objectContaining({ unitId: s.unitId, source: "AIRBNB", path: t2.path })]);
    await revokeExportToken(a.actor("OWNER"), s.unitId, "AIRBNB");
    expect(await resolveExportToken(t2.token)).toBeNull();
    expect(await resolveExportToken("nonsense")).toBeNull();
  });

  it("is owner/manager only, and staff cannot read the links", async () => {
    const s = await setup("Token Perm Home");
    await expect(createOrRotateExportToken(a.actor("STAFF"), s.unitId, "AIRBNB")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getExportUrls(a.actor("STAFF"), s.propertyId)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
