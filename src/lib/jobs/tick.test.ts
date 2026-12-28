import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { addFeed } from "@/lib/ical/feeds";
import { connectMailbox } from "@/lib/mailbox/connection";
import type { ExtractedBookingInfo, Extractor } from "@/lib/mailbox/extract";
import type { InboundEmail, MailFetcher } from "@/lib/mailbox/types";
import { createProperty } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { listDue } from "./due";
import { runTick } from "./tick";

const NOW = new Date("2027-02-01T09:00:00Z");
const ICS = (d: string) => `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:x\r\nDTSTART;VALUE=DATE:${d}\r\nDTEND;VALUE=DATE:${String(Number(d) + 1)}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
const other: ExtractedBookingInfo = {
  classification: "OTHER", guestName: null, guestEmail: null, guestPhone: null, checkIn: null, checkOut: null, guestsCount: null,
  propertyHint: null, externalReservationId: null, amountTotal: null, currency: null, messageBody: "n/a", confidence: 0.1,
};
const extractor: Extractor = { extract: async () => other };
const mail = (id: string): InboundEmail => ({ messageId: id, from: "automated@airbnb.com", subject: "s", text: "t", receivedAt: new Date("2027-01-31T10:00:00Z") });

let a: TestOrg;
let b: TestOrg;
async function seed(org: TestOrg, name: string, feedUrl: string) {
  const res = await createProperty(org.actor("OWNER"), { city: "Indore", state: "MP", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1, basePrice: 5000, name });
  if (!res.ok) throw new Error("setup");
  const unit = await adminDb.unit.findFirstOrThrow({ where: { propertyId: res.property.id } });
  const feed = await addFeed(org.actor("OWNER"), { unitId: unit.id, source: "AIRBNB", url: feedUrl });
  await connectMailbox(org.actor("OWNER"), { email: `${name}@example.com`.replace(/ /g, "").toLowerCase(), imapHost: "imap.example.com", imapPort: 993, imapSecure: true, password: "pw" }, { testLogin: async () => ({ ok: true }) });
  return { unitId: unit.id, feedId: feed.id };
}
const fetcher = (log: string[]): MailFetcher => ({
  testLogin: async () => ({ ok: true }),
  fetchNew: async (c) => (log.push(c.user), [mail(`<${c.user}-1@airbnb.com>`)]),
});

beforeAll(async () => {
  a = await makeOrg(["OWNER"]);
  b = await makeOrg(["OWNER"]);
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("runTick", () => {
  it("runs due feeds and mailboxes of every organization, each inside its own organization, and then they are not due", async () => {
    const sa = await seed(a, "Tick Home A", "https://example.com/a.ics");
    const sb = await seed(b, "Tick Home B", "https://example.com/b.ics");
    const log: string[] = [];
    const fetchText = async (url: string) => (url.includes("/a.ics") ? ICS("20270310") : ICS("20270320"));
    const res = await runTick({ fetcher: fetcher(log), extractor, fetchText, now: NOW });
    expect(res.errors).toBe(0);
    expect(res.feeds).toBeGreaterThanOrEqual(2);
    expect(res.mailboxes).toBeGreaterThanOrEqual(2);

    const nightsA = await adminDb.inventoryNight.findMany({ where: { unitId: sa.unitId } });
    const nightsB = await adminDb.inventoryNight.findMany({ where: { unitId: sb.unitId } });
    expect(nightsA.map((n) => n.date.toISOString().slice(0, 10))).toEqual(["2027-03-10"]);
    expect(nightsB.map((n) => n.date.toISOString().slice(0, 10))).toEqual(["2027-03-20"]);
    expect(nightsA.every((n) => n.organizationId === a.organizationId)).toBe(true);
    const mailsA = await adminDb.processedEmail.findMany({ where: { organizationId: a.organizationId } });
    expect(mailsA.map((m) => m.emailMessageId)).toEqual([expect.stringContaining("tickhomea@example.com")]);
    expect([...new Set(log)]).toEqual(expect.arrayContaining(["tickhomea@example.com", "tickhomeb@example.com"]));

    const due = await listDue(NOW, 100);
    expect(due.feeds.some((f) => f.feedId === sa.feedId || f.feedId === sb.feedId)).toBe(false);
    expect(due.mailboxes.some((m) => m.organizationId === a.organizationId || m.organizationId === b.organizationId)).toBe(false);
  });

  it("honours the batch limit and leaves the rest for the next tick", async () => {
    const c = await makeOrg(["OWNER"]);
    const d = await makeOrg(["OWNER"]);
    const sc = await seed(c, "Limit Home C", "https://example.com/c.ics");
    const sd = await seed(d, "Limit Home D", "https://example.com/d.ics");
    await adminDb.calendarFeed.updateMany({ where: { id: { in: [sc.feedId, sd.feedId] } }, data: { nextRunAt: new Date("2000-01-01") } });
    const fetchText = async () => ICS("20270410");
    const first = await runTick({ fetcher: fetcher([]), extractor, fetchText, now: NOW, limit: 1 });
    expect(first.feeds).toBe(1);
    const second = await runTick({ fetcher: fetcher([]), extractor, fetchText, now: NOW, limit: 1 });
    expect(second.feeds).toBe(1);
    const synced = await adminDb.calendarFeed.findMany({ where: { id: { in: [sc.feedId, sd.feedId] } } });
    expect(synced.every((f) => f.lastSyncedAt)).toBe(true);
  });

  it("does not stop for one organization whose work throws", async () => {
    const c = await makeOrg(["OWNER"]);
    const d = await makeOrg(["OWNER"]);
    const sc = await seed(c, "Throw Home C", "https://example.com/tc.ics");
    const sd = await seed(d, "Throw Home D", "https://example.com/td.ics");
    const exploding: MailFetcher = {
      testLogin: async () => ({ ok: true }),
      fetchNew: async (cred) => {
        if (cred.user.startsWith("throwhomec")) throw new Error("boom");
        return [];
      },
    };
    const res = await runTick({ fetcher: exploding, extractor, fetchText: async () => ICS("20270510"), now: NOW });
    expect(res.errors).toBe(0); // a failing fetch is recorded on the mailbox, not a tick error
    expect((await adminDb.mailboxConnection.findUniqueOrThrow({ where: { organizationId: c.organizationId } })).consecutiveFailures).toBe(1);
    expect((await adminDb.mailboxConnection.findUniqueOrThrow({ where: { organizationId: d.organizationId } })).lastSyncAt).not.toBeNull();
    expect((await adminDb.calendarFeed.findUniqueOrThrow({ where: { id: sd.feedId } })).lastSyncedAt).not.toBeNull();
    void sc;
  });

  it("skips mailboxes when no extractor is available but still syncs feeds", async () => {
    const c = await makeOrg(["OWNER"]);
    const sc = await seed(c, "NoKey Home", "https://example.com/nk.ics");
    const res = await runTick({ fetcher: fetcher([]), extractor: null, fetchText: async () => ICS("20270610"), now: NOW });
    expect(res.errors).toBe(0);
    expect((await adminDb.calendarFeed.findUniqueOrThrow({ where: { id: sc.feedId } })).lastSyncedAt).not.toBeNull();
    expect((await adminDb.mailboxConnection.findUniqueOrThrow({ where: { organizationId: c.organizationId } })).lastSyncAt).toBeNull();
  });
});
