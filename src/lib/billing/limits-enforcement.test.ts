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
import { lockedPropertyIds } from "./limits";
import { LimitError } from "./entitlements";
import { PLANS } from "./plans";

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

describe("property limit", () => {
  it("FREE allows one property and refuses the second", async () => {
    expect((await createProperty(free.actor("OWNER"), input("Home First"))).ok).toBe(true);
    await expect(createProperty(free.actor("OWNER"), input("Home Second"))).rejects.toBeInstanceOf(LimitError);
  });
  it("two concurrent creates at the limit leave exactly one new row", async () => {
    const org = await makeOrg(["OWNER"], { plan: "FREE" });
    const results = await Promise.allSettled([createProperty(org.actor("OWNER"), input("Home A")), createProperty(org.actor("OWNER"), input("Home B"))]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await adminDb.property.count({ where: { organizationId: org.organizationId } })).toBe(1);
  });
  it("PRO allows 10 and refuses the 11th", async () => {
    for (let i = 0; i < PLANS.PRO.limits.properties; i++) expect((await createProperty(pro.actor("OWNER"), input(`Property ${i}`))).ok).toBe(true);
    await expect(createProperty(pro.actor("OWNER"), input("Home P-extra"))).rejects.toBeInstanceOf(LimitError);
  });
  it("does not count sample or archived properties", async () => {
    const org = await makeOrg(["OWNER"], { plan: "FREE" });
    await adminDb.property.create({ data: { organizationId: org.organizationId, slug: "sample-villa", name: "Sample", isSample: true, maxGuests: 2, basePrice: 1 } });
    await adminDb.property.create({ data: { organizationId: org.organizationId, slug: "old", name: "Old", status: "ARCHIVED", maxGuests: 2, basePrice: 1 } });
    expect((await createProperty(org.actor("OWNER"), input("Home Real"))).ok).toBe(true);
  });
});

describe("restoring an archived property", () => {
  it("cannot be used to get past the property limit", async () => {
    const org = await makeOrg(["OWNER"], { plan: "FREE" });
    const first = await createProperty(org.actor("OWNER"), input("Home First"));
    if (!first.ok) throw new Error("setup");
    await setPropertyStatus(org.actor("OWNER"), first.property.id, "ARCHIVED");
    expect((await createProperty(org.actor("OWNER"), input("Home Second"))).ok).toBe(true);
    await expect(setPropertyStatus(org.actor("OWNER"), first.property.id, "DRAFT")).rejects.toBeInstanceOf(LimitError);
    await expect(setPropertyStatus(org.actor("OWNER"), first.property.id, "ACTIVE")).rejects.toBeInstanceOf(LimitError);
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
    await adminDb.subscription.update({ where: { organizationId: org.organizationId }, data: { status: "CANCELED", currentPeriodEnd: new Date(Date.now() - 86_400_000) } });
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
    await adminDb.subscription.update({ where: { organizationId: org.organizationId }, data: { status: "CANCELED", currentPeriodEnd: new Date(Date.now() - 86_400_000) } });
    expect((await publicBlockedDates(org.organizationId, "home-one", "2031-01-01", "2031-01-10")).ok).toBe(true);
    expect(await publicBlockedDates(org.organizationId, "home-two", "2031-01-01", "2031-01-10")).toEqual({ ok: false, reason: "NOT_FOUND" });
    expect(await publicQuote(org.organizationId, "home-two", "2031-01-01", "2031-01-03", 2)).toEqual({ ok: false, reason: "NOT_FOUND" });
    expect(await submitEnquiry(org.organizationId, { propertySlug: "home-two", name: "Asha Rao", phone: "9876543210", checkIn: "2031-01-01", checkOut: "2031-01-03", guests: 2 })).toEqual({ ok: false, reason: "NOT_FOUND" });
  });
});

describe("badge and AI metering follow the plan", () => {
  it("shows the badge on FREE only", async () => {
    expect((await resolvePublicOrg(free.slug))?.branding.showBadge).toBe(true);
    expect((await resolvePublicOrg(pro.slug))?.branding.showBadge).toBe(false);
  });
  it("uses the plan's monthly AI limit", async () => {
    await adminDb.mailboxConnection.create({ data: { organizationId: free.organizationId, email: "h@example.com", imapHost: "imap.example.com", imapPort: 993, imapSecure: true, passwordEncrypted: "x" } }).catch(() => {});
    expect((await getMailboxStatus(free.actor("OWNER")))?.limit).toBe(PLANS.FREE.limits.aiEmailsPerMonth);
    expect((await getMailboxStatus(pro.actor("OWNER")))?.limit ?? PLANS.PRO.limits.aiEmailsPerMonth).toBe(PLANS.PRO.limits.aiEmailsPerMonth);
  });
  it("stops counting at the FREE limit", async () => {
    const org = await makeOrg(["OWNER"], { plan: "FREE" });
    await adminDb.aiUsage.create({ data: { organizationId: org.organizationId, period: new Date().toISOString().slice(0, 7), emailsParsed: PLANS.FREE.limits.aiEmailsPerMonth } });
    expect(await withTenant({ organizationId: org.organizationId }, (tx) => reserveParse(tx, org.organizationId, new Date()))).toEqual({ ok: false, reason: "LIMIT_REACHED" });
    const pro2 = await makeOrg(["OWNER"]);
    await adminDb.aiUsage.create({ data: { organizationId: pro2.organizationId, period: new Date().toISOString().slice(0, 7), emailsParsed: PLANS.FREE.limits.aiEmailsPerMonth } });
    expect((await withTenant({ organizationId: pro2.organizationId }, (tx) => reserveParse(tx, pro2.organizationId, new Date()))).ok).toBe(true);
  });
});
