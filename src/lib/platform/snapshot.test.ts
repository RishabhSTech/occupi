import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { cleanupFixtures, makeOrg, seedProperty, type TestOrg } from "@/lib/testing/fixtures";
import { recordPayment } from "./actions";
import { platformInvoiceHtml } from "./invoices";
import { getSnapshot, planState, systemChecks } from "./snapshot";

const ADMIN = "boss@occupi.test";
const DAY = 86_400_000;
let org: TestOrg;
beforeAll(async () => {
  process.env.PLATFORM_ADMIN_EMAILS = ADMIN;
  org = await makeOrg(["OWNER", "STAFF"], { plan: "FREE" });
  await seedProperty(org.organizationId, "Real Home", { active: true });
  await adminDb.auditLog.create({ data: { organizationId: org.organizationId, actor: org.actor("OWNER").userId, action: "upgrade.requested", detail: { note: "Please" }, createdAt: new Date(Date.now() - DAY) } });
  await adminDb.auditLog.create({ data: { organizationId: org.organizationId, actor: "someone", action: "reservation.created", summary: "Booking for Guest Secret", detail: { guest: "Guest Secret" } } });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});
const mine = async () => {
  const data = await getSnapshot(ADMIN);
  return { data, b: data.businesses.find((x) => x.id === org.organizationId)! };
};

describe("getSnapshot", () => {
  it("is closed to anyone who is not a platform admin", async () => {
    await expect(getSnapshot("owner@host.test")).rejects.toThrow(/platform admin/i);
    await expect(platformInvoiceHtml("owner@host.test", "x")).rejects.toThrow(/platform admin/i);
  });
  it("shows setup, owner and an unanswered request, never guest details", async () => {
    const { data, b } = await mine();
    expect(b).toMatchObject({ plan: "NOT_PAYING", homes: 1, live: 1, members: 2, inbox: "none", suspended: false });
    expect(b.ownerEmail).toMatch(/^owner-/);
    expect(b.setup).toMatchObject({ home: true, price: true, live: true, photo: false });
    expect(b.request?.note).toBe("Please");
    expect(JSON.stringify(data)).not.toContain("Guest Secret");
  });
  it("answers the request once a payment is recorded", async () => {
    await recordPayment(ADMIN, org.organizationId, { baseAmountPaise: 99_900, properties: 1, reference: "SNAP-1", paidOn: new Date(), months: 1 });
    const { data, b } = await mine();
    expect(b).toMatchObject({ plan: "PAYING", paidProperties: 1, request: null });
    const invoice = data.invoices.find((i) => i.businessId === org.organizationId)!;
    expect(invoice.reference).toBe("SNAP-1");
    expect(await platformInvoiceHtml(ADMIN, invoice.id)).toContain("Tax invoice");
  });
});

describe("planState", () => {
  const now = new Date("2026-06-20T00:00:00Z");
  const sub = (days: number | null, status: "ACTIVE" | "CANCELED" = "ACTIVE") => ({ plan: "PRO", status, currentPeriodEnd: days === null ? null : new Date(now.getTime() + days * DAY), paidProperties: 1, founding: false });
  it("names each stage of paid time", () => {
    expect(planState(null, now)).toBe("NOT_PAYING");
    const free = (end: Date) => planState({ plan: "PRO", status: "ACTIVE", currentPeriodEnd: end, freeMonthEndsAt: end, paidProperties: 1, founding: false }, now);
    expect(free(new Date(now.getTime() + 86_400_000))).toBe("FREE_MONTH");
    expect(free(new Date(now.getTime() - 86_400_000))).toBe("FREE_ENDED");
    expect(free(new Date(now.getTime() - 8 * 86_400_000))).toBe("LAPSED");
    expect(planState(sub(null), now)).toBe("FREE_ACCESS");
    expect(planState(sub(10), now)).toBe("PAYING");
    expect(planState(sub(-3), now)).toBe("GRACE");
    expect(planState(sub(-8), now)).toBe("LAPSED");
    expect(planState(sub(0, "CANCELED"), now)).toBe("LAPSED");
  });
});

describe("systemChecks", () => {
  it("says set or missing and never the value", () => {
    const checks = systemChecks({ SMTP_HOST: "smtp.secret.example", SUPPLIER_GSTIN: "22AAAAA0000A1Z5" });
    expect(checks.find((c) => c.id === "email")!.ok).toBe(true);
    expect(checks.find((c) => c.id === "gst")!.ok).toBe(false);
    expect(JSON.stringify(checks)).not.toContain("secret");
    expect(JSON.stringify(checks)).not.toContain("22AAAAA");
  });
});
