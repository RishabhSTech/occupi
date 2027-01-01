import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { findMembership } from "@/lib/auth/guards";
import { adminDb, db } from "@/lib/db/client";
import { resolvePublicOrg } from "@/lib/site/public";
import { getEntitlements } from "@/lib/billing/entitlements";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { isPlatformAdmin } from "./guard";
import { listOrganizations, setOrganizationStatus } from "./organizations";
import { recordPayment, setPlan, setTier } from "./actions";

const ADMIN = "boss@occupi.test";
const DAY = 86_400_000;
let free: TestOrg;
beforeAll(async () => {
  process.env.PLATFORM_ADMIN_EMAILS = ` ${ADMIN.toUpperCase()} , other@occupi.test`;
  free = await makeOrg(["OWNER"], { plan: "FREE" });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});
const audits = (orgId: string) => adminDb.auditLog.findMany({ where: { organizationId: orgId }, orderBy: { createdAt: "asc" } });
const pay = (ref: string, over: Record<string, unknown> = {}) => recordPayment(ADMIN, free.organizationId, { baseAmountPaise: 99_900, properties: 2, reference: ref, paidOn: new Date(), months: 1, ...over } as never);

describe("isPlatformAdmin", () => {
  it("matches the allow-list ignoring case and spaces", () => {
    expect(isPlatformAdmin(ADMIN)).toBe(true);
    expect(isPlatformAdmin("OTHER@occupi.test")).toBe(true);
    expect(isPlatformAdmin("owner@host.test")).toBe(false);
    expect(isPlatformAdmin(null)).toBe(false);
    expect(isPlatformAdmin("")).toBe(false);
  });
  it("means nobody when the list is empty", () => {
    const saved = process.env.PLATFORM_ADMIN_EMAILS;
    process.env.PLATFORM_ADMIN_EMAILS = "";
    expect(isPlatformAdmin("")).toBe(false);
    expect(isPlatformAdmin(ADMIN)).toBe(false);
    process.env.PLATFORM_ADMIN_EMAILS = saved;
  });
});

describe("recordPayment", () => {
  it("moves a FREE organization to PRO for the paid months and issues an invoice", async () => {
    const before = Date.now();
    await pay("UTR-100");
    const e = await getEntitlements(free.organizationId);
    expect(e.plan).toBe("PRO");
    expect(e.periodEnd!.getTime()).toBeGreaterThan(before + 27 * DAY);
    expect(e.periodEnd!.getTime()).toBeLessThan(before + 32 * DAY);
    expect(await adminDb.invoice.count({ where: { organizationId: free.organizationId, paymentReference: "UTR-100" } })).toBe(1);
  });
  it("is idempotent for the same reference and extends from the current end for a new one", async () => {
    const end1 = (await getEntitlements(free.organizationId)).periodEnd!;
    await pay("UTR-100");
    expect((await getEntitlements(free.organizationId)).periodEnd).toEqual(end1);
    expect(await adminDb.invoice.count({ where: { organizationId: free.organizationId } })).toBe(1);
    await pay("UTR-101", { months: 2 });
    const end2 = (await getEntitlements(free.organizationId)).periodEnd!;
    expect(end2.getTime() - end1.getTime()).toBeGreaterThan(58 * DAY);
    expect(end2.getTime() - end1.getTime()).toBeLessThan(63 * DAY);
  });
  it("rejects bad amounts, months and references and unknown organizations", async () => {
    await expect(pay("X1", { baseAmountPaise: 0 })).rejects.toThrow();
    await expect(pay("X2", { baseAmountPaise: 10.5 })).rejects.toThrow();
    await expect(pay("X3", { months: 0 })).rejects.toThrow();
    await expect(pay("X4", { months: 25 })).rejects.toThrow();
    await expect(pay("   ")).rejects.toThrow();
    await expect(recordPayment(ADMIN, "does-not-exist", { baseAmountPaise: 1000, reference: "Z", paidOn: new Date(), months: 1, properties: 1 })).rejects.toThrow();
  });
  it("refuses a caller who is not a platform admin", async () => {
    await expect(recordPayment("owner@host.test", free.organizationId, { baseAmountPaise: 1000, reference: "NOPE", paidOn: new Date(), months: 1, properties: 1 })).rejects.toThrow(/platform admin/i);
  });
});

describe("setPlan and setTier", () => {
  it("ends paid time without deleting anything and can be paid again", async () => {
    await setPlan(ADMIN, free.organizationId, "FREE");
    expect((await getEntitlements(free.organizationId)).plan).toBe("FREE");
    expect(await adminDb.invoice.count({ where: { organizationId: free.organizationId } })).toBe(2);
    await pay("UTR-102");
    expect((await getEntitlements(free.organizationId)).plan).toBe("PRO");
  });
  it("moves a business between Direct and Pro", async () => {
    await setTier(ADMIN, free.organizationId, "DIRECT");
    expect((await getEntitlements(free.organizationId)).tier).toBe("DIRECT");
    await pay("UTR-103");
    expect((await getEntitlements(free.organizationId)).tier).toBe("DIRECT");
    await setTier(ADMIN, free.organizationId, "PRO");
    expect((await getEntitlements(free.organizationId)).tier).toBe("PRO");
  });
  it("audit-logs every change with the admin's email", async () => {
    const actions = (await audits(free.organizationId)).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(["payment.recorded", "plan.set", "tier.set"]));
    expect((await audits(free.organizationId)).every((a) => a.actor === ADMIN)).toBe(true);
  });
});

describe("suspension", () => {
  it("takes the public site and member access down, audit-logs the reason, and restores", async () => {
    const o = await makeOrg(["OWNER"]);
    expect(await resolvePublicOrg(o.slug)).not.toBeNull();
    await setOrganizationStatus(ADMIN, o.organizationId, "SUSPENDED", "chargeback");
    expect(await resolvePublicOrg(o.slug)).toBeNull();
    expect(await findMembership(o.actor("OWNER").userId, o.slug)).toBeNull();
    const [row] = await audits(o.organizationId);
    expect(row).toMatchObject({ actor: ADMIN, action: "status.set" });
    expect(JSON.stringify(row.detail)).toContain("chargeback");
    await setOrganizationStatus(ADMIN, o.organizationId, "ACTIVE", "resolved");
    expect(await resolvePublicOrg(o.slug)).not.toBeNull();
    expect(await findMembership(o.actor("OWNER").userId, o.slug)).not.toBeNull();
  });
  it("rejects an unknown status", async () => {
    await expect(setOrganizationStatus(ADMIN, free.organizationId, "DELETED" as never, "x")).rejects.toThrow();
  });
});

describe("listOrganizations", () => {
  it("returns counts and plan only, never guest or reservation data", async () => {
    const rows = await listOrganizations(ADMIN);
    const mine = rows.find((r) => r.id === free.organizationId)!;
    expect(Object.keys(mine).sort()).toEqual(["createdAt", "emailsThisMonth", "id", "live", "members", "name", "paidProperties", "plan", "planStatus", "properties", "referralCredited", "referredBy", "slug", "status", "tier"]);
    expect(mine).toMatchObject({ plan: "PRO", members: 1, properties: 0 });
    await expect(listOrganizations("owner@host.test")).rejects.toThrow(/platform admin/i);
  });
});

describe("properties paid for", () => {
  const limit = async () => (await getEntitlements(free.organizationId)).limits.properties;
  it("is the number on the latest payment", async () => {
    await pay("UTR-COUNT-1", { properties: 3 });
    expect(await limit()).toBe(3);
  });
  it("is set by an admin grant, and ends with the paid time", async () => {
    await setPlan(ADMIN, free.organizationId, "PRO", { properties: 4 });
    expect(await limit()).toBe(4);
    await setPlan(ADMIN, free.organizationId, "FREE");
    expect(await limit()).toBe(0);
  });
});
