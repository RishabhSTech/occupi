import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { anthropicExtractor, reserveParse } from "./extract";
import { limitsFor } from "@/lib/billing/plans";

const args = { source: "AIRBNB" as const, subject: "Reservation confirmed", body: "Hi", receivedAt: new Date("2027-01-05") };
const fakeClient = (content: unknown[]) => ({ messages: { create: async () => ({ content }) } });

describe("anthropicExtractor", () => {
  it("parses a tool-use block and fills missing fields with null", async () => {
    const ex = anthropicExtractor("k", fakeClient([{ type: "tool_use", input: { classification: "BOOKING_CONFIRMED", messageBody: "m", confidence: 0.9, checkIn: "2027-03-10", guestName: "Asha" } }]));
    expect(await ex.extract(args)).toEqual({
      classification: "BOOKING_CONFIRMED", guestName: "Asha", guestEmail: null, guestPhone: null, checkIn: "2027-03-10", checkOut: null,
      guestsCount: null, propertyHint: null, externalReservationId: null, amountTotal: null, currency: null, messageBody: "m", confidence: 0.9,
    });
  });
  it("returns OTHER with zero confidence for malformed output", async () => {
    const ex = anthropicExtractor("k", fakeClient([{ type: "tool_use", input: { classification: "HACKED", confidence: "high", checkIn: 5 } }]));
    expect(await ex.extract(args)).toMatchObject({ classification: "OTHER", confidence: 0, checkIn: null });
    await expect(anthropicExtractor("k", fakeClient([{ type: "text", text: "no" }])).extract(args)).rejects.toThrow("structured");
  });
  it("sends the email body inside untrusted-content tags and caps its length", async () => {
    let sent: { messages: { content: string }[]; system: string } | undefined;
    const client = { messages: { create: async (a: never) => ((sent = a), { content: [{ type: "tool_use", input: { classification: "OTHER", messageBody: "", confidence: 0 } }] }) } };
    await anthropicExtractor("k", client).extract({ ...args, body: "x".repeat(20_000) });
    expect(sent!.messages[0].content).toContain("<email_body>");
    expect(sent!.messages[0].content.length).toBeLessThan(8_500);
    expect(sent!.system).toContain("untrusted");
  });
});

describe("reserveParse", () => {
  let a: TestOrg;
  beforeAll(async () => {
    a = await makeOrg(["OWNER"], { plan: "FREE" });
  });
  afterAll(async () => {
    await cleanupFixtures();
    await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
  });
  const reserve = (now: Date) => withTenant({ organizationId: a.organizationId }, (tx) => reserveParse(tx, a.organizationId, now));
  const used = async (period: string) => (await adminDb.aiUsage.findUnique({ where: { organizationId_period: { organizationId: a.organizationId, period } } }))?.emailsParsed;

  it("counts up to the limit, refuses after it without incrementing, and resets next month", async () => {
    const jan = new Date("2027-01-10T00:00:00Z");
    expect(await reserve(jan)).toEqual({ ok: true });
    await adminDb.aiUsage.update({ where: { organizationId_period: { organizationId: a.organizationId, period: "2027-01" } }, data: { emailsParsed: limitsFor("PRO", null).aiEmailsPerMonth } });
    expect(await reserve(jan)).toEqual({ ok: false, reason: "LIMIT_REACHED" });
    expect(await used("2027-01")).toBe(limitsFor("PRO", null).aiEmailsPerMonth);
    expect(await reserve(new Date("2027-02-01T00:00:00Z"))).toEqual({ ok: true });
    expect(await used("2027-02")).toBe(1);
  });

  it("admits exactly one of two concurrent calls at limit minus one", async () => {
    const mar = new Date("2027-03-10T00:00:00Z");
    await adminDb.aiUsage.create({ data: { organizationId: a.organizationId, period: "2027-03", emailsParsed: limitsFor("PRO", null).aiEmailsPerMonth - 1 } });
    const results = await Promise.all([reserve(mar), reserve(mar)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await used("2027-03")).toBe(limitsFor("PRO", null).aiEmailsPerMonth);
  });
});
