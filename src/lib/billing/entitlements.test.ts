import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { getEntitlements, LimitError } from "./entitlements";
import { limitsFor } from "./plans";

let org: TestOrg;
beforeAll(async () => {
  org = await makeOrg(["OWNER"], { plan: "FREE" });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

const DAY = 86_400_000;
const setSub = (data: { plan?: "FREE" | "PRO"; status?: "ACTIVE" | "PAST_DUE" | "CANCELED"; currentPeriodEnd?: Date | null; tier?: "DIRECT" | "PRO" }) =>
  adminDb.subscription.upsert({
    where: { organizationId: org.organizationId },
    create: { organizationId: org.organizationId, plan: "PRO", status: "ACTIVE", paidProperties: 3, ...data },
    update: data,
  });

describe("getEntitlements", () => {
  it("is FREE without a subscription row", async () => {
    expect(await getEntitlements(org.organizationId)).toMatchObject({ plan: "FREE", status: "FREE", tier: "PRO", limits: limitsFor("PRO", null), periodEnd: null });
  });
  it("is PRO for an ACTIVE subscription", async () => {
    const end = new Date(Date.now() + 20 * DAY);
    await setSub({ plan: "PRO", status: "ACTIVE", currentPeriodEnd: end });
    expect(await getEntitlements(org.organizationId)).toMatchObject({ plan: "PRO", status: "ACTIVE", tier: "PRO", limits: limitsFor("PRO", 3), periodEnd: end });
  });
  it("keeps PRO for 7 days of PAST_DUE and then falls back to FREE limits", async () => {
    await setSub({ status: "PAST_DUE", currentPeriodEnd: new Date(Date.now() - 3 * DAY) });
    expect((await getEntitlements(org.organizationId)).plan).toBe("PRO");
    await setSub({ status: "PAST_DUE", currentPeriodEnd: new Date(Date.now() - 8 * DAY) });
    expect(await getEntitlements(org.organizationId)).toMatchObject({ plan: "FREE", status: "PAST_DUE", limits: limitsFor("PRO", null) });
  });
  it("is FREE once CANCELED and keeps the chosen plan", async () => {
    await setSub({ status: "CANCELED", tier: "DIRECT" });
    expect(await getEntitlements(org.organizationId)).toMatchObject({ plan: "FREE", status: "CANCELED", tier: "DIRECT", limits: limitsFor("DIRECT", null) });
    await setSub({ tier: "PRO" });
  });
  it("keeps a canceled-at-period-end subscription PRO until the period ends", async () => {
    await setSub({ status: "CANCELED", currentPeriodEnd: new Date(Date.now() + 5 * DAY) });
    expect((await getEntitlements(org.organizationId)).plan).toBe("PRO");
  });
});

describe("expiry without a payment service", () => {
  it("ends an ACTIVE period 7 days after its end date, but never one with no end date", async () => {
    await setSub({ status: "ACTIVE", currentPeriodEnd: new Date(Date.now() - 3 * DAY) });
    expect((await getEntitlements(org.organizationId)).plan).toBe("PRO");
    await setSub({ status: "ACTIVE", currentPeriodEnd: new Date(Date.now() - 8 * DAY) });
    expect((await getEntitlements(org.organizationId)).plan).toBe("FREE");
    await setSub({ status: "ACTIVE", currentPeriodEnd: null });
    expect((await getEntitlements(org.organizationId)).plan).toBe("PRO");
  });
});

describe("LimitError", () => {
  it("names the limit", () => {
    expect(new LimitError("properties").limit).toBe("properties");
  });
});

describe("subscription isolation", () => {
  it("rejects a row for another organization inside a tenant transaction", async () => {
    const other = await makeOrg(["OWNER"]);
    await expect(
      withTenant({ organizationId: org.organizationId }, (tx) => tx.subscription.create({ data: { organizationId: other.organizationId, plan: "PRO", status: "ACTIVE" } })),
    ).rejects.toThrow();
  });
  it("hides another organization's subscription", async () => {
    const other = await makeOrg(["OWNER"]);
        const rows = await withTenant({ organizationId: org.organizationId }, (tx) => tx.subscription.findMany());
    expect(rows.map((r) => r.organizationId)).not.toContain(other.organizationId);
  });
});
