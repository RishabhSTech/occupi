import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/auth/permissions";
import { adminDb, db } from "@/lib/db/client";
import { capturingSender } from "@/lib/email/capture";
import { cleanupFixtures, makeOrg, seedProperty, type TestOrg } from "@/lib/testing/fixtures";
import { getBillingSummary, requestUpgrade } from "./summary";

let free: TestOrg;
let pro: TestOrg;
beforeAll(async () => {
  process.env.PLATFORM_ADMIN_EMAILS = "boss@occupi.test, second@occupi.test";
  free = await makeOrg(["OWNER", "MANAGER", "STAFF"], { plan: "FREE" });
  pro = await makeOrg(["OWNER"]);
  await seedProperty(free.organizationId, "Home One", { active: true });
  await seedProperty(free.organizationId, "Home Two", { active: true });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("getBillingSummary", () => {
  it("shows plan, usage against limits and locked count", async () => {
    const s = await getBillingSummary(free.actor("OWNER"));
    expect(s.plan).toBe("FREE");
    expect(s.usage).toMatchObject({ properties: 2, teamMembers: 3, emailsThisMonth: 0 });
    expect(s.limits).toMatchObject({ properties: 0, teamMembers: 2 });
    expect(s.lockedProperties).toBe(2);
    expect(s.invoices).toEqual([]);
    expect((await getBillingSummary(pro.actor("OWNER"))).plan).toBe("PRO");
  });
  it("refuses staff", async () => {
    await expect(getBillingSummary(free.actor("STAFF"))).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("requestUpgrade", () => {
  it("emails every platform admin and audit-logs it, owner only", async () => {
    const sender = capturingSender();
    await requestUpgrade(free.actor("OWNER"), "Please upgrade us", sender);
    expect(sender.sent.map((m) => m.to).sort()).toEqual(["boss@occupi.test", "second@occupi.test"]);
    expect(sender.sent[0].text).toContain("Please upgrade us");
    expect(await adminDb.auditLog.count({ where: { organizationId: free.organizationId, action: "upgrade.requested" } })).toBe(1);
    await expect(requestUpgrade(free.actor("MANAGER"), "x", sender)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
