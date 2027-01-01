import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/auth/permissions";
import { adminDb, db } from "@/lib/db/client";
import { capturingSender } from "@/lib/email/capture";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { listEnquiries, markEnquiryHandled, submitEnquiry } from "./enquiry";

const NOW = new Date("2027-01-05T10:00:00Z");
let a: TestOrg;
let b: TestOrg;
let propA: string;
const input = (over: Record<string, unknown> = {}) => ({ propertySlug: "enq-a", name: "Asha Rao", phone: "+91 98765 43210", email: "asha@guest.test", checkIn: "2027-03-10", checkOut: "2027-03-12", guests: 2, message: "Is early check-in possible?", ...over });
const counts = () => Promise.all([adminDb.reservation.count({ where: { organizationId: a.organizationId } }), adminDb.inventoryNight.count({ where: { organizationId: a.organizationId } })]);

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
  const mk = async (org: TestOrg, slug: string, extra: Record<string, unknown> = {}) =>
    (await adminDb.property.create({ data: { organizationId: org.organizationId, slug, name: `Enq ${slug}`, status: "ACTIVE", maxGuests: 3, basePrice: 1000, ...extra } })).id;
  propA = await mk(a, "enq-a");
  await mk(a, "enq-draft", { status: "DRAFT" });
  await mk(b, "enq-b");
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("submitEnquiry", () => {
  it("stores the enquiry, emails the owner in plain text, and holds no dates", async () => {
    const before = await counts();
    const sender = capturingSender();
    expect(await submitEnquiry(a.organizationId, input(), { sender, now: NOW })).toEqual({ ok: true });
    expect(await counts()).toEqual(before);
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0].subject).toBe("New enquiry: Enq enq-a");
    expect(sender.sent[0].text).toContain("Asha Rao");
    expect(sender.sent[0].text).toContain("2027-03-10");
    expect(sender.sent[0].text).not.toMatch(/<[a-z]+/i);
    const row = await adminDb.enquiry.findFirstOrThrow({ where: { organizationId: a.organizationId, propertyId: propA } });
    expect(row).toMatchObject({ guestName: "Asha Rao", guests: 2, status: "NEW" });
  });
  it("ignores a filled honeypot silently", async () => {
    const sender = capturingSender();
    const n = await adminDb.enquiry.count({ where: { organizationId: a.organizationId } });
    expect(await submitEnquiry(a.organizationId, input({ website: "http://spam.test", phone: "+91 11111 22222" }), { sender, now: NOW })).toEqual({ ok: true });
    expect(await adminDb.enquiry.count({ where: { organizationId: a.organizationId } })).toBe(n);
    expect(sender.sent).toHaveLength(0);
  });
  it("strips line breaks from the name so mail headers cannot be injected", async () => {
    const sender = capturingSender();
    await submitEnquiry(a.organizationId, input({ name: "Eve\r\nBcc: x@y.z", phone: "+91 22222 33333", checkIn: "2027-04-01", checkOut: "2027-04-02" }), { sender, now: NOW });
    expect(sender.sent[0].subject).not.toMatch(/[\r\n]/);
    const row = await adminDb.enquiry.findFirstOrThrow({ where: { organizationId: a.organizationId, guestPhone: "+91 22222 33333" } });
    expect(row.guestName).not.toMatch(/[\r\n]/);
  });
  it("is not found for unknown, draft and other-organization properties", async () => {
    for (const slug of ["nope", "enq-draft", "enq-b"]) expect(await submitEnquiry(a.organizationId, input({ propertySlug: slug }), { now: NOW })).toEqual({ ok: false, reason: "NOT_FOUND" });
  });
  it("rejects bad input", async () => {
    const bad = [
      { name: "" }, { name: "x".repeat(81) }, { phone: "abc" }, { phone: "123" }, { email: "nope" }, { message: "x".repeat(1001) },
      { checkIn: "2027-03-12", checkOut: "2027-03-10" }, { checkIn: "2027-03-10", checkOut: "2028-06-01" }, { checkIn: "2026-12-01", checkOut: "2026-12-03" },
      { guests: 0 }, { guests: 9 },
    ];
    for (const over of bad) expect(await submitEnquiry(a.organizationId, input({ phone: "+91 33333 44444", ...over }), { now: NOW })).toEqual({ ok: false, reason: "INVALID" });
  });
  it("accepts a number written with brackets, and stores it without them", async () => {
    const over = { phone: "(+91) 88888.77777", checkIn: "2027-08-01", checkOut: "2027-08-02" };
    expect(await submitEnquiry(a.organizationId, input(over), { sender: capturingSender(), now: NOW })).toEqual({ ok: true });
    expect(await adminDb.enquiry.count({ where: { organizationId: a.organizationId, guestPhone: "+91 8888877777" } })).toBe(1);
  });
  it("stores the same phone, property and dates once within a day", async () => {
    const over = { phone: "+91 44444 55555", checkIn: "2027-05-01", checkOut: "2027-05-03" };
    expect(await submitEnquiry(a.organizationId, input(over), { now: NOW })).toEqual({ ok: true });
    expect(await submitEnquiry(a.organizationId, input(over), { now: NOW })).toEqual({ ok: false, reason: "DUPLICATE" });
    expect(await adminDb.enquiry.count({ where: { organizationId: a.organizationId, guestPhone: over.phone } })).toBe(1);
  });
  it("limits one phone to five enquiries a day", async () => {
    const phone = "+91 55555 66666";
    const results = [];
    for (let i = 0; i < 6; i++) results.push(await submitEnquiry(a.organizationId, input({ phone, checkIn: `2027-06-0${i + 1}`, checkOut: `2027-06-0${i + 2}` }), { now: NOW }));
    expect(results.slice(0, 5).every((r) => r.ok)).toBe(true);
    expect(results[5]).toEqual({ ok: false, reason: "RATE_LIMITED" });
  });
  it("limits an organization to 20 enquiries an hour", async () => {
    const c = await makeOrg(["OWNER"]);
    await adminDb.property.create({ data: { organizationId: c.organizationId, slug: "enq-c", name: "C", status: "ACTIVE", maxGuests: 3 } });
    let last;
    for (let i = 0; i < 21; i++) last = await submitEnquiry(c.organizationId, input({ propertySlug: "enq-c", phone: `+91 7000${String(i).padStart(2, "0")} 1111`, checkIn: "2027-07-01", checkOut: "2027-07-02" }), { now: NOW });
    expect(last).toEqual({ ok: false, reason: "RATE_LIMITED" });
  });
});

describe("enquiry inbox", () => {
  it("lets staff list and mark handled, and keeps organizations apart", async () => {
    const mine = await listEnquiries(a.actor("STAFF"));
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((e) => e.propertyName.startsWith("Enq enq-a"))).toBe(true);
    await markEnquiryHandled(a.actor("STAFF"), mine[0].id);
    expect((await listEnquiries(a.actor("STAFF"), { status: "HANDLED" })).map((e) => e.id)).toContain(mine[0].id);
    expect(await listEnquiries(b.actor("OWNER"))).toEqual([]);
    await expect(markEnquiryHandled(b.actor("OWNER"), mine[0].id)).rejects.toThrow();
  });
  it("is closed to the owner portal", async () => {
    await expect(listEnquiries(a.actor("OWNER_PORTAL"))).rejects.toBeInstanceOf(ForbiddenError);
  });
});
