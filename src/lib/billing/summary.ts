import "server-only";
import { assertCan, ForbiddenError, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { teamEmail } from "@/lib/email/platform";
import { getEmailSender, type EmailSender } from "@/lib/email/send";
import { periodOf } from "@/lib/mailbox/limits";
import { freeMonthState, getEntitlementsTx, PAST_DUE_GRACE_DAYS } from "./entitlements";
import { freeMonthAvailable } from "./free-month";
import { lockedPropertyIds } from "./limits";
import { TIERS } from "./plans";

/** Where the host stands with the free first month. Null once it is behind them. */
export type FreeMonth = { state: "available" } | { state: "running" | "ended"; endsAt: Date; hiddenFrom: Date };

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
    const sub = await tx.subscription.findUnique({ where: { organizationId: actor.organizationId } });
    const state = freeMonthState(sub, now);
    let freeMonth: FreeMonth | null = null;
    if (state && sub?.freeMonthEndsAt) freeMonth = { state, endsAt: sub.freeMonthEndsAt, hiddenFrom: new Date(sub.freeMonthEndsAt.getTime() + PAST_DUE_GRACE_DAYS * 86_400_000) };
    else if (properties === 0 && (await freeMonthAvailable(tx, actor.organizationId, sub))) freeMonth = { state: "available" };
    return {
      freeMonth,
      plan: e.plan, status: e.status, tier: e.tier, periodEnd: e.periodEnd, limits: e.limits,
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
    const { tier } = await getEntitlementsTx(tx, actor.organizationId);
    const found = await tx.organization.findUniqueOrThrow({ where: { id: actor.organizationId }, select: { name: true, slug: true } });
    return { ...found, plan: TIERS[tier].name };
  });
  const admins = (process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const email = teamEmail({ title: `Payment request: ${org.name}`, body: `${org.name} (${org.slug}) asked to pay. Plan now: ${org.plan}.\n\n${message || "(no note)"}` });
  for (const to of admins) {
    try {
      await sender.send(to, email.subject, email.text, { html: email.html });
    } catch (error) {
      console.error("[billing] could not email a platform admin", error instanceof Error ? error.message : "unknown error");
    }
  }
}
