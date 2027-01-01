import { afterAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { listDue } from "@/lib/jobs/due";
import { connectMailbox } from "@/lib/mailbox/connection";
import type { Extractor } from "@/lib/mailbox/extract";
import { pollMailbox } from "@/lib/mailbox/poll";
import { getChecklist } from "@/lib/onboarding/checklist";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { getEntitlements } from "./entitlements";
import { chooseTier, TierChangeError } from "./tier";

afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

const subOf = (org: TestOrg) => adminDb.subscription.findUnique({ where: { organizationId: org.organizationId } });
const login = { testLogin: async () => ({ ok: true as const }) };
const inbox = { email: "h@example.com", imapHost: "imap.example.com", imapPort: 993, imapSecure: true, password: "secret" };

describe("choosing a plan", () => {
  it("lets an unpaid owner move both ways, and writes it down", async () => {
    const org = await makeOrg(["OWNER", "MANAGER"], { plan: "FREE" });
    await chooseTier(org.actor("OWNER"), "DIRECT");
    expect((await getEntitlements(org.organizationId)).tier).toBe("DIRECT");
    await chooseTier(org.actor("OWNER"), "PRO");
    expect((await getEntitlements(org.organizationId)).tier).toBe("PRO");
    expect(await adminDb.auditLog.count({ where: { organizationId: org.organizationId, action: "tier.set" } })).toBe(2);
  });
  it("is the owner's choice only", async () => {
    const org = await makeOrg(["OWNER", "MANAGER"], { plan: "FREE" });
    await expect(chooseTier(org.actor("MANAGER"), "DIRECT")).rejects.toThrow();
    expect(await subOf(org)).toBeNull();
  });
  it("can still be changed during the free month, without losing the month", async () => {
    const org = await makeOrg(["OWNER"], { plan: "FREE" });
    const end = new Date(Date.now() + 20 * 86_400_000);
    await adminDb.subscription.create({ data: { organizationId: org.organizationId, plan: "PRO", status: "ACTIVE", paidProperties: 1, currentPeriodEnd: end, freeMonthEndsAt: end } });
    await chooseTier(org.actor("OWNER"), "DIRECT");
    expect(await subOf(org)).toMatchObject({ tier: "DIRECT", paidProperties: 1, freeMonthEndsAt: end });
  });
  it("goes to the team once money is paid", async () => {
    const org = await makeOrg(["OWNER"]);
    await adminDb.subscription.update({ where: { organizationId: org.organizationId }, data: { tier: "DIRECT" } });
    await expect(chooseTier(org.actor("OWNER"), "PRO")).rejects.toBeInstanceOf(TierChangeError);
    expect((await subOf(org))?.tier).toBe("DIRECT");
  });
});

describe("what Direct does not have", () => {
  const direct = async () => {
    const org = await makeOrg(["OWNER"]);
    await adminDb.subscription.update({ where: { organizationId: org.organizationId }, data: { tier: "DIRECT" } });
    return org;
  };

  it("cannot connect a booking inbox", async () => {
    const org = await direct();
    await expect(connectMailbox(org.actor("OWNER"), inbox, login)).rejects.toMatchObject({ limit: "bookingInbox" });
    expect(await adminDb.mailboxConnection.count({ where: { organizationId: org.organizationId } })).toBe(0);
  });
  it("has a saved inbox left unread, by the daily job too", async () => {
    const org = await makeOrg(["OWNER"]);
    await connectMailbox(org.actor("OWNER"), inbox, login);
    const due = async () => (await listDue(new Date(Date.now() + 60_000), 500)).mailboxes.map((m) => m.organizationId);
    expect(await due()).toContain(org.organizationId);
    await adminDb.subscription.update({ where: { organizationId: org.organizationId }, data: { tier: "DIRECT" } });
    expect(await due()).not.toContain(org.organizationId);
    const never = async () => { throw new Error("not reached"); };
    const result = await pollMailbox(org.organizationId, { fetcher: { testLogin: login.testLogin, fetchNew: never }, extractor: never as unknown as Extractor, now: new Date(Date.now() + 60_000) });
    expect(result).toEqual({ skipped: "NOT_IN_PLAN" });
  });
  it("has no inbox step to finish", async () => {
    const org = await direct();
    expect((await getChecklist(org.actor("OWNER"))).steps.map((s) => s.id)).not.toContain("inbox");
  });
});
