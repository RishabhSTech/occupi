import { randomUUID } from "node:crypto";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { capturingSender } from "@/lib/email/capture";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { connectMailbox } from "./connection";
import type { ExtractedBookingInfo, Extractor } from "./extract";
import { pollMailbox } from "./poll";
import type { ImapCredentials, InboundEmail, MailFetcher } from "./types";

const PASSWORD = "p@ss-VERY-SECRET";
const NOW = new Date("2027-02-01T09:00:00Z");
const other: ExtractedBookingInfo = {
  classification: "OTHER", guestName: null, guestEmail: null, guestPhone: null, checkIn: null, checkOut: null, guestsCount: null,
  propertyHint: null, externalReservationId: null, amountTotal: null, currency: null, messageBody: "n/a", confidence: 0.1,
};
const extractor: Extractor = { extract: async () => other };
const mail = (over: Partial<InboundEmail> = {}): InboundEmail => ({
  messageId: `<${randomUUID()}@airbnb.com>`, from: "automated@airbnb.com", subject: "s", text: "t", receivedAt: new Date("2027-01-31T10:00:00Z"), ...over,
});
const fetcherOf = (fn: (c: ImapCredentials, since: Date) => Promise<InboundEmail[]>): MailFetcher & { calls: ImapCredentials[] } => {
  const calls: ImapCredentials[] = [];
  return { calls, testLogin: async () => ({ ok: true }), fetchNew: async (c, s) => (calls.push(c), fn(c, s)) };
};
const authError = () => Object.assign(new Error("Invalid credentials"), { authenticationFailed: true });

async function freshOrg() {
  const org = await makeOrg(["OWNER"]);
  await connectMailbox(org.actor("OWNER"), { email: "host@example.com", imapHost: "imap.example.com", imapPort: 993, imapSecure: true, password: PASSWORD }, { testLogin: async () => ({ ok: true }) });
  return org;
}
const poll = (org: TestOrg, fetcher: MailFetcher, extra: { now?: Date; sender?: ReturnType<typeof capturingSender> } = {}) =>
  pollMailbox(org.organizationId, { fetcher, extractor, now: extra.now ?? NOW, sender: extra.sender });
const conn = (org: TestOrg) => adminDb.mailboxConnection.findUniqueOrThrow({ where: { organizationId: org.organizationId } });

afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("pollMailbox", () => {
  it("ingests the emails, moves lastSyncAt, and is not due again straight away", async () => {
    const org = await freshOrg();
    const f = fetcherOf(async () => [mail(), mail()]);
    expect(await poll(org, f)).toEqual({ processed: 2, needsReview: 0, failed: 0, skipped: 0 });
    expect((await conn(org)).lastSyncAt?.toISOString()).toBe(NOW.toISOString());
    expect(f.calls[0]).toEqual({ host: "imap.example.com", port: 993, secure: true, user: "host@example.com", pass: PASSWORD });
    expect(await poll(org, f)).toEqual({ skipped: "NOT_DUE" });
    expect(f.calls).toHaveLength(1);
  });

  it("skips emails it has already seen on the next due poll", async () => {
    const org = await freshOrg();
    const same = [mail()];
    await poll(org, fetcherOf(async () => same));
    const later = new Date(NOW.getTime() + 10 * 60_000);
    expect(await poll(org, fetcherOf(async () => same), { now: later })).toEqual({ processed: 0, needsReview: 0, failed: 0, skipped: 1 });
  });

  it("reports LEASED while another poll holds the lease, and NOT_CONNECTED without a mailbox", async () => {
    const org = await freshOrg();
    await adminDb.mailboxConnection.update({ where: { organizationId: org.organizationId }, data: { leaseUntil: new Date(NOW.getTime() + 60_000) } });
    expect(await poll(org, fetcherOf(async () => []))).toEqual({ skipped: "LEASED" });
    const none = await makeOrg(["OWNER"]);
    expect(await poll(none, fetcherOf(async () => []))).toEqual({ skipped: "NOT_CONNECTED" });
  });

  it("ingests each email once when two polls start together", async () => {
    const org = await freshOrg();
    const emails = [mail(), mail(), mail()];
    const results = await Promise.all([poll(org, fetcherOf(async () => emails)), poll(org, fetcherOf(async () => emails))]);
    expect(results.filter((r) => "processed" in r)).toHaveLength(1);
    expect(await adminDb.processedEmail.count({ where: { organizationId: org.organizationId } })).toBe(3);
  });

  it("stops after a login failure, alerts once, and resumes after reconnecting", async () => {
    const org = await freshOrg();
    const sender = capturingSender();
    const bad = fetcherOf(async () => {
      throw authError();
    });
    await poll(org, bad, { sender });
    expect(await conn(org)).toMatchObject({ status: "ERROR", consecutiveFailures: 1 });
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0].text).not.toContain(PASSWORD);
    expect(await poll(org, bad, { sender, now: new Date(NOW.getTime() + 3_600_000) })).toEqual({ skipped: "NOT_CONNECTED" });
    expect(sender.sent).toHaveLength(1);
    await connectMailbox(org.actor("OWNER"), { email: "host@example.com", imapHost: "imap.example.com", imapPort: 993, imapSecure: true, password: PASSWORD }, { testLogin: async () => ({ ok: true }) });
    expect(await poll(org, fetcherOf(async () => []))).toMatchObject({ processed: 0 });
  });

  it("keeps retrying after network failures and alerts once, on the third", async () => {
    const org = await freshOrg();
    const sender = capturingSender();
    const down = fetcherOf(async () => {
      throw new Error("getaddrinfo ENOTFOUND imap.example.com");
    });
    for (let i = 0; i < 4; i++) await poll(org, down, { sender, now: new Date(NOW.getTime() + i * 3_600_000) });
    expect(await conn(org)).toMatchObject({ status: "CONNECTED", consecutiveFailures: 4 });
    expect(sender.sent).toHaveLength(1);
    await poll(org, fetcherOf(async () => []), { now: new Date(NOW.getTime() + 10 * 3_600_000) });
    expect(await conn(org)).toMatchObject({ consecutiveFailures: 0, lastError: null });
  });

  it("does not let one bad email stop the rest", async () => {
    const org = await freshOrg();
    let n = 0;
    const flaky: Extractor = { extract: async () => { if (n++ === 0) throw new Error("API down"); return other; } };
    const res = await pollMailbox(org.organizationId, { fetcher: fetcherOf(async () => [mail(), mail(), mail()]), extractor: flaky, now: NOW });
    expect(res).toEqual({ processed: 2, needsReview: 0, failed: 1, skipped: 0 });
  });

  it("never logs the password", async () => {
    const org = await freshOrg();
    const spies = (["log", "error", "warn"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    await poll(org, fetcherOf(async () => { throw new Error("boom"); }));
    await poll(org, fetcherOf(async () => [mail()]), { now: new Date(NOW.getTime() + 3_600_000) });
    expect(JSON.stringify(spies.flatMap((s) => s.mock.calls))).not.toContain(PASSWORD);
    expect((await conn(org)).lastError ?? "").not.toContain(PASSWORD);
  });
});
