import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { createProperty, setPropertyStatus } from "@/lib/property/properties";
import { getMailboxStatus } from "@/lib/mailbox/connection";
import { reserveParse } from "@/lib/mailbox/extract";
import { withTenant } from "@/lib/db/tenant";
import { getPublicProperty, listPublicProperties, resolvePublicOrg } from "@/lib/site/public";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { publicBlockedDates, publicQuote } from "@/lib/site/availability";
import { submitEnquiry } from "@/lib/site/enquiry";
import { lockedPropertyIds, MAX_SAVED_PROPERTIES } from "./limits";
import { LimitError } from "./entitlements";
import { limitsFor } from "./plans";

let free: TestOrg;
let pro: TestOrg;
const input = (name: string) => ({ name, city: "Indore", state: "MP", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1, basePrice: 1000 });

beforeAll(async () => {
  free = await makeOrg(["OWNER"], { plan: "FREE" });
  pro = await makeOrg(["OWNER"]);
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

const goLive = (org: TestOrg, id: string) => setPropertyStatus(org.actor("OWNER"), id, "ACTIVE");
async function make(org: TestOrg, name: string) {
  const r = await createProperty(org.actor("OWNER"), input(name));
  if (!r.ok) throw new Error("setup");
  return r.property.id;
}
const payFor = (org: TestOrg, paidProperties: number) =>
  adminDb.subscription.upsert({
    where: { organizationId: org.organizationId },
    create: { organizationId: org.organizationId, plan: "PRO", status: "ACTIVE", paidProperties },
    update: { paidProperties, status: "ACTIVE", currentPeriodEnd: null },
  });

describe("paying per property", () => {
  it("puts an unpaid business's first property live free for a month, and no second one", async () => {
    const org = await makeOrg(["OWNER"], { plan: "FREE" });
    const first = await make(org, "Home First");
    const second = await make(org, "Home Second");
    const before = Date.now();
    await goLive(org, first);
    const sub = await adminDb.subscription.findUniqueOrThrow({ where: { organizationId: org.organizationId } });
    expect(sub).toMatchObject({ plan: "PRO", status: "ACTIVE", paidProperties: 1 });
    expect(sub.freeMonthEndsAt).toEqual(sub.currentPeriodEnd);
    const days = (sub.freeMonthEndsAt!.getTime() - before) / 86_400_000;
    expect(days).toBeGreaterThan(27.9);
    expect(days).toBeLessThan(31.1);
    await expect(goLive(org, second)).rejects.toMatchObject({ limit: "unpaid" });
    expect((await listPublicProperties(org.organizationId)).map((p) => p.name)).toEqual(["Home First"]);
  });
  it("lets as many properties go live as were paid for, whichever the host picks", async () => {
    const org = await makeOrg(["OWNER"], { plan: "FREE" });
    const first = await make(org, "Home First");
    const second = await make(org, "Home Second");
    await payFor(org, 1);
    await goLive(org, second);
    await expect(goLive(org, first)).rejects.toMatchObject({ limit: "unpaid" });
    await goLive(org, second); // already live: nothing more to pay
    await setPropertyStatus(org.actor("OWNER"), second, "DRAFT");
    await goLive(org, first);
  });
  it("cannot be beaten by going live twice at once", async () => {
    const org = await makeOrg(["OWNER"], { plan: "FREE" });
    const ids = [await make(org, "Home First"), await make(org, "Home Second")];
    await payFor(org, 1);
    const results = await Promise.allSettled(ids.map((id) => goLive(org, id)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });
  it("caps saved properties, not counting sample or archived ones", async () => {
    const org = await makeOrg(["OWNER"], { plan: "FREE" });
    const row = (slug: string, extra: object = {}) => ({ organizationId: org.organizationId, slug, name: slug, maxGuests: 2, basePrice: 1, ...extra });
    await adminDb.property.createMany({ data: Array.from({ length: MAX_SAVED_PROPERTIES - 1 }, (_, i) => row(`p${i}`)) });
    await adminDb.property.createMany({ data: [row("sample-villa", { isSample: true }), row("old", { status: "ARCHIVED" })] });
    await make(org, "Home Last");
    await expect(createProperty(org.actor("OWNER"), input("Home Over"))).rejects.toMatchObject({ limit: "properties" });
    const old = await adminDb.property.findFirstOrThrow({ where: { organizationId: org.organizationId, slug: "old" } });
    await expect(setPropertyStatus(org.actor("OWNER"), old.id, "DRAFT")).rejects.toBeInstanceOf(LimitError);
  });
});

describe("downgrade locks instead of deleting", () => {
  it("locks the newest extras, hides them publicly and refuses to activate them", async () => {
    const org = await makeOrg(["OWNER"]);
    const ids: string[] = [];
    for (const n of ["Home One", "Home Two", "Home Three"]) {
      const r = await createProperty(org.actor("OWNER"), input(n));
      if (!r.ok) throw new Error("setup");
      ids.push(r.property.id);
      await setPropertyStatus(org.actor("OWNER"), r.property.id, "ACTIVE");
      await new Promise((r2) => setTimeout(r2, 5));
    }
    await adminDb.subscription.update({ where: { organizationId: org.organizationId }, data: { paidProperties: 1 } });
    expect(await adminDb.property.count({ where: { organizationId: org.organizationId } })).toBe(3);
    const locked = await withTenant({ organizationId: org.organizationId }, (tx) => lockedPropertyIds(tx, org.organizationId));
    expect([...locked].sort()).toEqual([ids[1], ids[2]].sort());
    expect((await listPublicProperties(org.organizationId)).map((p) => p.name)).toEqual(["Home One"]);
    expect(await getPublicProperty(org.organizationId, "home-two")).toBeNull();
    await adminDb.property.update({ where: { id: ids[2] }, data: { status: "DRAFT" } });
    await expect(setPropertyStatus(org.actor("OWNER"), ids[2], "ACTIVE")).rejects.toBeInstanceOf(LimitError);
  });
  it("also closes availability, quote and enquiry for a locked property", async () => {
    const org = await makeOrg(["OWNER"]);
    for (const n of ["Home One", "Home Two"]) {
      const r = await createProperty(org.actor("OWNER"), input(n));
      if (!r.ok) throw new Error("setup");
      await setPropertyStatus(org.actor("OWNER"), r.property.id, "ACTIVE");
      await new Promise((r2) => setTimeout(r2, 5));
    }
    await adminDb.subscription.update({ where: { organizationId: org.organizationId }, data: { paidProperties: 1 } });
    expect((await publicBlockedDates(org.organizationId, "home-one", "2031-01-01", "2031-01-10")).ok).toBe(true);
    expect(await publicBlockedDates(org.organizationId, "home-two", "2031-01-01", "2031-01-10")).toEqual({ ok: false, reason: "NOT_FOUND" });
    expect(await publicQuote(org.organizationId, "home-two", "2031-01-01", "2031-01-03", 2)).toEqual({ ok: false, reason: "NOT_FOUND" });
    expect(await submitEnquiry(org.organizationId, { propertySlug: "home-two", name: "Asha Rao", phone: "9876543210", checkIn: "2031-01-01", checkOut: "2031-01-03", guests: 2 })).toEqual({ ok: false, reason: "NOT_FOUND" });
  });
});

describe("when paid time ends", () => {
  it("hides every live property", async () => {
    const org = await makeOrg(["OWNER"]);
    await goLive(org, await make(org, "Home One"));
    await adminDb.subscription.update({ where: { organizationId: org.organizationId }, data: { status: "CANCELED", currentPeriodEnd: new Date(Date.now() - 86_400_000) } });
    expect(await listPublicProperties(org.organizationId)).toEqual([]);
  });
});

describe("badge and AI metering follow the plan", () => {
  it("shows the badge on FREE only", async () => {
    expect((await resolvePublicOrg(free.slug))?.branding.showBadge).toBe(true);
    expect((await resolvePublicOrg(pro.slug))?.branding.showBadge).toBe(false);
  });
  it("uses the plan's monthly AI limit", async () => {
    await adminDb.mailboxConnection.create({ data: { organizationId: free.organizationId, email: "h@example.com", imapHost: "imap.example.com", imapPort: 993, imapSecure: true, passwordEncrypted: "x" } }).catch(() => {});
    expect((await getMailboxStatus(free.actor("OWNER")))?.limit).toBe(limitsFor("PRO", null).aiEmailsPerMonth);
    expect((await getMailboxStatus(pro.actor("OWNER")))?.limit ?? limitsFor("PRO", 10).aiEmailsPerMonth).toBe(limitsFor("PRO", 10).aiEmailsPerMonth);
  });
  it("stops counting at the FREE limit", async () => {
    const org = await makeOrg(["OWNER"], { plan: "FREE" });
    await adminDb.aiUsage.create({ data: { organizationId: org.organizationId, period: new Date().toISOString().slice(0, 7), emailsParsed: limitsFor("PRO", null).aiEmailsPerMonth } });
    expect(await withTenant({ organizationId: org.organizationId }, (tx) => reserveParse(tx, org.organizationId, new Date()))).toEqual({ ok: false, reason: "LIMIT_REACHED" });
    const pro2 = await makeOrg(["OWNER"]);
    await adminDb.aiUsage.create({ data: { organizationId: pro2.organizationId, period: new Date().toISOString().slice(0, 7), emailsParsed: limitsFor("PRO", null).aiEmailsPerMonth } });
    expect((await withTenant({ organizationId: pro2.organizationId }, (tx) => reserveParse(tx, pro2.organizationId, new Date()))).ok).toBe(true);
  });
});

describe("the free first month", () => {
  const subOf = (org: TestOrg) => adminDb.subscription.findUnique({ where: { organizationId: org.organizationId } });
  const newOrg = () => makeOrg(["OWNER"], { plan: "FREE" });
  const past = (days: number) => new Date(Date.now() - days * 86_400_000);
  const endMonth = (org: TestOrg, daysAgo: number) =>
    adminDb.subscription.update({ where: { organizationId: org.organizationId }, data: { currentPeriodEnd: past(daysAgo), freeMonthEndsAt: past(daysAgo) } });

  it("does not restart when the property is taken down, archived, removed or added again", async () => {
    const org = await newOrg();
    const first = await make(org, "Home First");
    await goLive(org, first);
    const end = (await subOf(org))!.freeMonthEndsAt;
    await setPropertyStatus(org.actor("OWNER"), first, "ARCHIVED");
    await adminDb.property.delete({ where: { id: first } });
    await goLive(org, await make(org, "Home Again"));
    expect((await subOf(org))!.freeMonthEndsAt).toEqual(end);
    expect(await adminDb.auditLog.count({ where: { organizationId: org.organizationId, action: "free_month.started" } })).toBe(1);
  });
  it("hides the property 7 days after the month ends, and will not give another", async () => {
    const org = await newOrg();
    const first = await make(org, "Home First");
    await goLive(org, first);
    await endMonth(org, 6);
    expect(await listPublicProperties(org.organizationId)).toHaveLength(1);
    await endMonth(org, 8);
    expect(await listPublicProperties(org.organizationId)).toEqual([]);
    await setPropertyStatus(org.actor("OWNER"), first, "DRAFT");
    await expect(goLive(org, first)).rejects.toMatchObject({ limit: "unpaid" });
  });
  it("is one per owner, not one per business", async () => {
    const one = await newOrg();
    const two = await newOrg();
    await goLive(one, await make(one, "Home One"));
    await adminDb.membership.create({ data: { organizationId: two.organizationId, userId: one.actor("OWNER").userId, role: "OWNER" } });
    await expect(goLive(two, await make(two, "Home Two"))).rejects.toMatchObject({ limit: "unpaid" });
    expect(await subOf(two)).toBeNull();
  });
  it("keeps the plan a host picked", async () => {
    const org = await newOrg();
    await adminDb.subscription.create({ data: { organizationId: org.organizationId, plan: "FREE", status: "ACTIVE", tier: "DIRECT" } });
    await goLive(org, await make(org, "Home First"));
    expect(await subOf(org)).toMatchObject({ tier: "DIRECT", plan: "PRO", paidProperties: 1 });
  });
  it("is not given to a business whose paid time the team ended", async () => {
    const org = await newOrg();
    await adminDb.subscription.create({ data: { organizationId: org.organizationId, plan: "PRO", status: "CANCELED", currentPeriodEnd: past(1) } });
    await expect(goLive(org, await make(org, "Home First"))).rejects.toMatchObject({ limit: "unpaid" });
  });
});
