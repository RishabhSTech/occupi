import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { addDays, todayIST } from "@/lib/dates";
import { createOrganization } from "@/lib/tenancy/create-organization";
import { createReservation } from "@/lib/booking/reservations";
import { cleanupFixtures, makeOrg, seedProperty, type TestOrg } from "@/lib/testing/fixtures";
import { grantReferralCredit } from "@/lib/platform/referrals";
import { referralLinkFor } from "./referrals";
import { qrSvg, siteUrlFor, whatsappShareText } from "./share";
import { savingsEstimate } from "./savings";

process.env.PLATFORM_ADMIN_EMAILS = "admin@occupi.test";
const ADMIN = "admin@occupi.test";
let a: TestOrg;
let b: TestOrg;
beforeAll(async () => {
  a = await makeOrg(["OWNER", "STAFF"]);
  b = await makeOrg(["OWNER"]);
});
afterAll(async () => {
  await adminDb.referralCredit.deleteMany({});
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("share helpers", () => {
  it("builds a site url, a scannable svg and a whatsapp message", async () => {
    process.env.APP_ROOT_DOMAIN = "occupi.test";
    expect(siteUrlFor("lime-kraft")).toBe("https://occupi.test/s/lime-kraft");
    const svg = await qrSvg("https://occupi.test/s/lime-kraft");
    expect(svg.startsWith("<svg")).toBe(true);
    const text = whatsappShareText("Lime Kraft", "https://x.test");
    expect(text).toContain("https://x.test");
    expect(decodeURIComponent(encodeURIComponent(text))).toBe(text);
  });
});

describe("savingsEstimate", () => {
  it("is 15% of direct, non-cancelled revenue from the last 90 days, own org only", async () => {
    const { propertyId } = await seedProperty(a.organizationId, "Savings Home", { active: true, basePrice: 1000 });
    const other = await seedProperty(b.organizationId, "Other", { active: true, basePrice: 1000 });
    const start = addDays(todayIST(), -10);
    const r = await createReservation(a.actor("OWNER"), { propertyId, checkIn: start, checkOut: addDays(start, 2), adults: 2, guest: { name: "G One" } });
    await createReservation(b.actor("OWNER"), { propertyId: other.propertyId, checkIn: start, checkOut: addDays(start, 2), adults: 2, guest: { name: "G Two" } });
    await adminDb.reservation.update({ where: { id: r.id }, data: { total: 10000 } });
    const old = addDays(todayIST(), -200);
    const oldRes = await createReservation(a.actor("OWNER"), { propertyId, checkIn: old, checkOut: addDays(old, 1), adults: 2, guest: { name: "Old" } });
    await adminDb.reservation.update({ where: { id: oldRes.id }, data: { total: 99999 } });
    const est = await savingsEstimate(a.actor("OWNER"));
    expect(est.directRevenue).toBe(10000);
    expect(est.estimatedSaved).toBe(1500);
    expect(est.percent).toBe(15);
  });
});

describe("referrals", () => {
  it("every organization has an 8-character referral code and a link", async () => {
    const link = await referralLinkFor(a.actor("OWNER"));
    expect(link.code).toMatch(/^[A-Z0-9]{8}$/);
    expect(link.url).toContain(`/start?ref=${link.code}`);
  });
  it("a new organization created with someone else's code records the referrer; unknown codes are ignored", async () => {
    const code = (await referralLinkFor(a.actor("OWNER"))).code;
    const founder = await adminDb.user.create({ data: { email: `ref-${Date.now()}@example.com` } });
    const slug = `ref-test-${Date.now()}`;
    const res = await createOrganization({ userId: founder.id, name: "Referred", slug, referralCode: code });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const org = await adminDb.organization.findUniqueOrThrow({ where: { id: res.organizationId } });
    expect(org.referredById).toBe(a.organizationId);
    const slug2 = `ref-test2-${Date.now()}`;
    const res2 = await createOrganization({ userId: founder.id, name: "Bad code", slug: slug2, referralCode: "NOPE1234" });
    expect(res2.ok).toBe(true);
    if (res2.ok) expect((await adminDb.organization.findUniqueOrThrow({ where: { id: res2.organizationId } })).referredById).toBeNull();
    await adminDb.organization.deleteMany({ where: { id: { in: [res.organizationId, ...(res2.ok ? [res2.organizationId] : [])] } } });
    await adminDb.user.delete({ where: { id: founder.id } });
  });
  it("cannot refer yourself: your own code is ignored when you already belong to that organization", async () => {
    const code = (await referralLinkFor(a.actor("OWNER"))).code;
    const res = await createOrganization({ userId: a.actor("OWNER").userId, name: "Second", slug: `self-${Date.now()}`, referralCode: code });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect((await adminDb.organization.findUniqueOrThrow({ where: { id: res.organizationId } })).referredById).toBeNull();
      await adminDb.organization.delete({ where: { id: res.organizationId } });
    }
  });
  it("grants the referrer one month, once per referred organization, audit-logged, admin only", async () => {
    const referrer = await makeOrg(["OWNER"], { plan: "FREE" });
    const referred = await makeOrg(["OWNER"], { plan: "FREE" });
    await adminDb.organization.update({ where: { id: referred.organizationId }, data: { referredById: referrer.organizationId } });
    await expect(grantReferralCredit("stranger@example.com", referred.organizationId)).rejects.toThrow(/platform admin/i);
    const first = await grantReferralCredit(ADMIN, referred.organizationId);
    expect(first.granted).toBe(true);
    const second = await grantReferralCredit(ADMIN, referred.organizationId);
    expect(second.granted).toBe(false);
    const sub = await adminDb.subscription.findUniqueOrThrow({ where: { organizationId: referrer.organizationId } });
    expect(sub.plan).toBe("PRO");
    expect(sub.currentPeriodEnd!.getTime()).toBeGreaterThan(Date.now() + 27 * 86_400_000);
    expect(await adminDb.referralCredit.count({ where: { referredId: referred.organizationId } })).toBe(1);
    expect(await adminDb.auditLog.count({ where: { organizationId: referrer.organizationId, action: "referral.granted" } })).toBe(1);
  });
  it("refuses an organization nobody referred", async () => {
    await expect(grantReferralCredit(ADMIN, b.organizationId)).rejects.toThrow(/not referred/i);
  });
});
