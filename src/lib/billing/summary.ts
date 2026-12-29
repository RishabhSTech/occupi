import "server-only";
import { assertCan, ForbiddenError, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { getEmailSender, type EmailSender } from "@/lib/email/send";
import { periodOf } from "@/lib/mailbox/limits";
import { getEntitlementsTx } from "./entitlements";
import { lockedPropertyIds } from "./limits";

/** What the host's billing page shows: plan, usage against limits, locked properties and recent invoices. */
export async function getBillingSummary(actor: Actor, now = new Date()) {
  assertCan(actor, "property:write");
  return withTenant(actor, async (tx) => {
    const e = await getEntitlementsTx(tx, actor.organizationId, now);
    const [properties, teamMembers, usage, locked, invoices] = await Promise.all([
      tx.property.count({ where: { isSample: false, status: "ACTIVE" } }),
      tx.membership.count(),
      tx.aiUsage.findUnique({ where: { organizationId_period: { organizationId: actor.organizationId, period: periodOf(now) } } }),
      lockedPropertyIds(tx, actor.organizationId),
      tx.invoice.findMany({ orderBy: { issuedAt: "desc" }, take: 12, select: { id: true, number: true, issuedAt: true, totalPaise: true, paymentReference: true } }),
    ]);
    return {
      plan: e.plan, status: e.status, founding: e.founding, periodEnd: e.periodEnd, limits: e.limits,
      usage: { properties, teamMembers, emailsThisMonth: usage?.emailsParsed ?? 0 },
      lockedProperties: locked.size, invoices,
    };
  });
}

/** Owner asks the Occupi team to take payment for their properties; the team confirms payment and does it in platform admin. */
export async function requestUpgrade(actor: Actor, note: string, sender: EmailSender = getEmailSender()): Promise<void> {
  if (actor.role !== "OWNER") throw new ForbiddenError("members:write");
  const message = note.trim().slice(0, 1000);
  const org = await withTenant(actor, async (tx) => {
    await tx.auditLog.create({ data: { organizationId: actor.organizationId, actor: actor.userId, action: "upgrade.requested", detail: { note: message } } });
    return tx.organization.findUniqueOrThrow({ where: { id: actor.organizationId }, select: { name: true, slug: true } });
  });
  const admins = (process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  for (const to of admins) {
    try {
      await sender.send(to, `Payment request: ${org.name}`, `${org.name} (${org.slug}) asked to pay for live properties.\n\n${message || "(no note)"}`);
    } catch (error) {
      console.error("[billing] could not email a platform admin", error instanceof Error ? error.message : "unknown error");
    }
  }
}
