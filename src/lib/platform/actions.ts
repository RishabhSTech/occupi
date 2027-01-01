import "server-only";
import { z } from "zod";
import { NotFoundError } from "@/lib/auth/permissions";
import { issueInvoice } from "@/lib/billing/invoice";
import { MAX_SAVED_PROPERTIES } from "@/lib/billing/plans";
import { adminDb } from "@/lib/db/client";
import { assertPlatformAdmin } from "./guard";

const paymentSchema = z.object({
  baseAmountPaise: z.number().int().min(1).max(100_000_000),
  reference: z.string().trim().min(1).max(100),
  paidOn: z.date(),
  months: z.number().int().min(1).max(24),
  /** How many properties may be live once this is paid. */
  properties: z.number().int().min(1).max(MAX_SAVED_PROPERTIES),
});

const addMonths = (d: Date, n: number) => {
  const r = new Date(d);
  r.setUTCMonth(r.getUTCMonth() + n);
  return r;
};

/**
 * Records a payment the team confirmed offline: moves the organization to PRO, extends the paid period from
 * the later of now and the current end, and issues the GST invoice. The same reference changes nothing the second time.
 */
export async function recordPayment(adminEmail: string, organizationId: string, input: z.input<typeof paymentSchema>, now = new Date()): Promise<{ invoiceNumber: string; duplicate: boolean }> {
  const actor = assertPlatformAdmin(adminEmail);
  const p = paymentSchema.parse(input);
  return adminDb.$transaction(async (tx) => {
    if (!(await tx.organization.findUnique({ where: { id: organizationId }, select: { id: true } }))) throw new NotFoundError("Organization");
    await tx.$queryRaw`select pg_advisory_xact_lock(hashtext(${organizationId + "|" + p.reference}))::text`;
    const existing = await tx.invoice.findUnique({ where: { organizationId_paymentReference: { organizationId, paymentReference: p.reference } } });
    if (existing) return { invoiceNumber: existing.number, duplicate: true };

    const invoice = await issueInvoice(tx, organizationId, { paymentReference: p.reference, baseAmountPaise: p.baseAmountPaise, issuedAt: p.paidOn });
    const sub = await tx.subscription.findUnique({ where: { organizationId } });
    const paid = sub && sub.plan === "PRO" && sub.currentPeriodEnd && sub.currentPeriodEnd > now ? sub.currentPeriodEnd : now;
    const currentPeriodEnd = addMonths(paid, p.months);
    await tx.subscription.upsert({
      where: { organizationId },
      create: { organizationId, plan: "PRO", status: "ACTIVE", currentPeriodEnd, paidProperties: p.properties },
      update: { plan: "PRO", status: "ACTIVE", currentPeriodEnd, canceledAt: null, paidProperties: p.properties },
    });
    await tx.auditLog.create({ data: { organizationId, actor, action: "payment.recorded", detail: { reference: p.reference, baseAmountPaise: p.baseAmountPaise, months: p.months, properties: p.properties, invoice: invoice.number } } });
    return { invoiceNumber: invoice.number, duplicate: false };
  });
}

/** FREE ends paid time now (nothing is deleted; live properties are hidden). PRO is a grant with no end date. */
export async function setPlan(
  adminEmail: string,
  organizationId: string,
  plan: "FREE" | "PRO",
  { properties, now = new Date() }: { properties?: number; now?: Date } = {},
): Promise<void> {
  const actor = assertPlatformAdmin(adminEmail);
  if (plan !== "FREE" && plan !== "PRO") throw new Error("Plan must be FREE or PRO.");
  await adminDb.$transaction(async (tx) => {
    if (!(await tx.organization.findUnique({ where: { id: organizationId }, select: { id: true } }))) throw new NotFoundError("Organization");
    const data = plan === "FREE" ? { plan: "PRO" as const, status: "CANCELED" as const, currentPeriodEnd: now, canceledAt: now } : { plan: "PRO" as const, status: "ACTIVE" as const, currentPeriodEnd: null, canceledAt: null };
    const current = await tx.subscription.findUnique({ where: { organizationId }, select: { paidProperties: true } });
    const paidProperties = plan === "PRO" ? (properties ?? (current?.paidProperties || 1)) : (current?.paidProperties ?? 0);
    await tx.subscription.upsert({ where: { organizationId }, create: { organizationId, ...data, paidProperties }, update: { ...data, paidProperties } });
    await tx.auditLog.create({ data: { organizationId, actor, action: "plan.set", detail: { plan, properties: paidProperties } } });
  });
}

export async function setFounding(adminEmail: string, organizationId: string, founding: boolean): Promise<void> {
  const actor = assertPlatformAdmin(adminEmail);
  await adminDb.$transaction(async (tx) => {
    if (!(await tx.organization.findUnique({ where: { id: organizationId }, select: { id: true } }))) throw new NotFoundError("Organization");
    if (founding) {
      // One lock for all, so two admins cannot both take the last seat.
      await tx.$queryRaw`select pg_advisory_xact_lock(hashtext('founding-seats'))::text`;
      if ((await tx.subscription.count({ where: { founding: true, organizationId: { not: organizationId } } })) >= 100) throw new Error("All 100 founding places are taken.");
    }
    await tx.subscription.upsert({ where: { organizationId }, create: { organizationId, plan: "FREE", status: "ACTIVE", founding }, update: { founding } });
    await tx.auditLog.create({ data: { organizationId, actor, action: "founding.set", detail: { founding } } });
  });
}

/** The GST add-on, switched on once it is paid for. Switching it off stops GST on new prices; issued invoices stay. */
export async function setGstAddon(adminEmail: string, organizationId: string, on: boolean): Promise<void> {
  const actor = assertPlatformAdmin(adminEmail);
  await adminDb.$transaction(async (tx) => {
    if (!(await tx.organization.findUnique({ where: { id: organizationId }, select: { id: true } }))) throw new NotFoundError("Organization");
    await tx.subscription.upsert({ where: { organizationId }, create: { organizationId, plan: "FREE", status: "ACTIVE", gstAddon: on }, update: { gstAddon: on } });
    await tx.auditLog.create({ data: { organizationId, actor, action: "gst.set", detail: { on } } });
  });
}
