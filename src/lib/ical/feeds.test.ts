import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/auth/permissions";
import { parseISODate as d } from "@/lib/dates";
import { adminDb, db } from "@/lib/db/client";
import { capturingSender } from "@/lib/email/capture";
import { createReservation } from "@/lib/booking/reservations";
import { createProperty, setPropertyStatus } from "@/lib/property/properties";
import { decryptForOrg } from "@/lib/secrets/crypto";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { addFeed, listFeeds, removeFeed, syncFeed } from "./feeds";

let a: TestOrg;
const base = { city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 10_000 };
const NOW = new Date("2027-01-01T08:00:00Z");
const URL1 = "https://www.airbnb.com/calendar/ical/123.ics?s=SECRETTOKEN";

const ics = (events: [string, string, string][]) =>
  "BEGIN:VCALENDAR\r\nVERSION:2.0\r\n" +
  events.map(([uid, s, e]) => `BEGIN:VEVENT\r\nUID:${uid}\r\nDTSTART;VALUE=DATE:${s}\r\nDTEND;VALUE=DATE:${e}\r\nEND:VEVENT\r\n`).join("") +
  "END:VCALENDAR\r\n";

async function setup(name: string, source: "AIRBNB" | "BOOKING_COM" = "AIRBNB") {
  const res = await createProperty(a.actor("OWNER"), { ...base, name });
  if (!res.ok) throw new Error("setup");
  await setPropertyStatus(a.actor("OWNER"), res.property.id, "ACTIVE");
  const unit = await adminDb.unit.findFirstOrThrow({ where: { propertyId: res.property.id } });
  const feed = await addFeed(a.actor("OWNER"), { unitId: unit.id, source, url: URL1 });
  return { propertyId: res.property.id, unitId: unit.id, feedId: feed.id };
}
const nights = (unitId: string) => adminDb.inventoryNight.findMany({ where: { unitId }, orderBy: { date: "asc" } });
const sync = (feedId: string, text: string | (() => Promise<string>), extra: { now?: Date; sender?: ReturnType<typeof capturingSender> } = {}) =>
  syncFeed({ organizationId: a.organizationId, feedId }, { fetchText: async () => (typeof text === "string" ? text : text()), now: NOW, ...extra });

beforeAll(async () => {
  a = await makeOrg();
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("addFeed / listFeeds / removeFeed", () => {
  it("stores the URL encrypted and never lists it", async () => {
    const s = await setup("Feed List Home");
    const row = await adminDb.calendarFeed.findUniqueOrThrow({ where: { id: s.feedId } });
    expect(row.urlEncrypted).not.toContain("SECRETTOKEN");
    expect(decryptForOrg(a.organizationId, row.urlEncrypted)).toBe(URL1);
    const listed = await listFeeds(a.actor("STAFF"), s.propertyId);
    expect(JSON.stringify(listed)).not.toContain("SECRETTOKEN");
    expect(JSON.stringify(listed)).not.toContain("/calendar/ical");
    expect(listed[0]).toMatchObject({ source: "AIRBNB", host: "www.airbnb.com", status: "OK" });
  });
  it("refuses private addresses, plain http and a second feed for the same OTA", async () => {
    const s = await setup("Feed Refuse Home");
    await expect(addFeed(a.actor("OWNER"), { unitId: s.unitId, source: "AGODA", url: "https://127.0.0.1/x.ics" })).rejects.toThrow();
    await expect(addFeed(a.actor("OWNER"), { unitId: s.unitId, source: "AGODA", url: "http://example.com/x.ics" })).rejects.toThrow();
    await expect(addFeed(a.actor("OWNER"), { unitId: s.unitId, source: "AIRBNB", url: URL1 })).rejects.toThrow("already has a feed");
  });
  it("is owner/manager only to add; staff can only read", async () => {
    const s = await setup("Feed Perm Home");
    await expect(addFeed(a.actor("STAFF"), { unitId: s.unitId, source: "AGODA", url: URL1 })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(removeFeed(a.actor("STAFF"), s.feedId)).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("removing a feed removes its blocks and nothing else", async () => {
    const s = await setup("Feed Remove Home");
    await sync(s.feedId, ics([["e1", "20270310", "20270312"]]));
    await adminDb.inventoryNight.create({ data: { organizationId: a.organizationId, unitId: s.unitId, date: d("2027-04-01"), blockReason: "manual" } });
    await removeFeed(a.actor("OWNER"), s.feedId);
    expect((await nights(s.unitId)).map((n) => n.blockReason)).toEqual(["manual"]);
  });
});

describe("syncFeed", () => {
  it("adds a block for every night of every event, and a repeat sync changes nothing", async () => {
    const s = await setup("Sync Add Home");
    const first = await sync(s.feedId, ics([["e1", "20270310", "20270313"], ["e2", "20270320", "20270321"]]));
    expect(first).toEqual({ ok: true, added: 4, removed: 0, conflicts: 0, events: 2 });
    expect((await nights(s.unitId)).map((n) => n.date.toISOString().slice(0, 10))).toEqual(["2027-03-10", "2027-03-11", "2027-03-12", "2027-03-20"]);
    const second = await sync(s.feedId, ics([["e1", "20270310", "20270313"], ["e2", "20270320", "20270321"]]));
    expect(second).toMatchObject({ ok: true, added: 0, removed: 0 });
    const row = await adminDb.calendarFeed.findUniqueOrThrow({ where: { id: s.feedId } });
    expect(row).toMatchObject({ status: "OK", consecutiveFailures: 0, lastEventCount: 2 });
    expect((await nights(s.unitId))[0].blockReason).toBe("Booked on Airbnb (calendar sync)");
  });

  it("removes only the nights of an event that left the feed", async () => {
    const s = await setup("Sync Remove Home");
    await sync(s.feedId, ics([["e1", "20270310", "20270312"], ["e2", "20270320", "20270322"]]));
    const res = await sync(s.feedId, ics([["e2", "20270320", "20270322"]]));
    expect(res).toMatchObject({ ok: true, added: 0, removed: 2 });
    expect(await nights(s.unitId)).toHaveLength(2);
  });

  it("skips a night held by a reservation, counts the conflict and alerts the owners once", async () => {
    const s = await setup("Sync Conflict Home");
    const r = await createReservation(a.actor("OWNER"), { propertyId: s.propertyId, checkIn: d("2027-03-11"), checkOut: d("2027-03-12"), adults: 2, guest: { name: "Direct Guest" } });
    const sender = capturingSender();
    const res = await sync(s.feedId, ics([["e1", "20270310", "20270313"]]), { sender });
    expect(res).toMatchObject({ ok: true, added: 2, conflicts: 1 });
    expect((await nights(s.unitId)).find((n) => n.reservationId === r.id)).toBeTruthy();
    expect(sender.sent).toHaveLength(1);
    await sync(s.feedId, ics([["e1", "20270310", "20270313"]]), { sender });
    expect(sender.sent).toHaveLength(1);
  });

  it("leaves a manual block on the same night untouched", async () => {
    const s = await setup("Sync Manual Home");
    await adminDb.inventoryNight.create({ data: { organizationId: a.organizationId, unitId: s.unitId, date: d("2027-03-10"), blockReason: "manual" } });
    const res = await sync(s.feedId, ics([["e1", "20270310", "20270312"]]));
    expect(res).toMatchObject({ ok: true, added: 1, conflicts: 1 });
    expect((await nights(s.unitId))[0].blockReason).toBe("manual");
  });

  it.each([
    ["an error page", "<html>500 Internal Server Error</html>"],
    ["an empty body", ""],
    ["garbage", "\u0000\u0001 not a calendar"],
  ])("keeps existing blocks when the feed returns %s", async (_n, body) => {
    const s = await setup(`Sync Bad ${_n}`);
    await sync(s.feedId, ics([["e1", "20270310", "20270312"]]));
    const res = await sync(s.feedId, body);
    expect(res.ok).toBe(false);
    expect(await nights(s.unitId)).toHaveLength(2);
    const row = await adminDb.calendarFeed.findUniqueOrThrow({ where: { id: s.feedId } });
    expect(row).toMatchObject({ status: "ERROR", consecutiveFailures: 1 });
    expect(row.lastError).toBeTruthy();
    expect(row.nextRunAt.getTime()).toBeGreaterThan(NOW.getTime());
  });

  it("keeps existing blocks when the fetch itself fails, and never stores the URL in the error", async () => {
    const s = await setup("Sync Throw Home");
    await sync(s.feedId, ics([["e1", "20270310", "20270312"]]));
    const res = await sync(s.feedId, async () => {
      throw new Error("Feed returned status 500");
    });
    expect(res).toEqual({ ok: false, error: "Feed returned status 500" });
    expect(await nights(s.unitId)).toHaveLength(2);
    expect((await adminDb.calendarFeed.findUniqueOrThrow({ where: { id: s.feedId } })).lastError).not.toContain("SECRETTOKEN");
  });

  it("alerts the owners on the third failure in a row only, and a good sync resets", async () => {
    const s = await setup("Sync Alert Home");
    const sender = capturingSender();
    const fail = async () => {
      throw new Error("boom");
    };
    for (let i = 0; i < 4; i++) await sync(s.feedId, fail, { sender });
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0].text).not.toContain("SECRETTOKEN");
    await sync(s.feedId, ics([]), { sender });
    const row = await adminDb.calendarFeed.findUniqueOrThrow({ where: { id: s.feedId } });
    expect(row).toMatchObject({ status: "OK", consecutiveFailures: 0, lastError: null });
  });

  it("runs once when two syncs start together", async () => {
    const s = await setup("Sync Lease Home");
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const slow = () => gate.then(() => ics([["e1", "20270310", "20270311"]]));
    const first = sync(s.feedId, slow);
    await new Promise((r) => setTimeout(r, 200));
    const second = await sync(s.feedId, ics([]));
    release();
    expect(second).toEqual({ ok: false, error: "Sync already running" });
    expect(await first).toMatchObject({ ok: true, added: 1 });
  });

  it("ignores nights that are already long past", async () => {
    const s = await setup("Sync Past Home");
    const res = await sync(s.feedId, ics([["old", "20261201", "20261205"], ["new", "20270105", "20270106"]]));
    expect(res).toMatchObject({ ok: true, added: 1 });
  });

  it("returns an error for a feed that does not exist", async () => {
    expect(await sync("no-such-feed", "x")).toEqual({ ok: false, error: "Feed not found" });
  });
});
