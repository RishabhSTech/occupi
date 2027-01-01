import "server-only";
import { ForbiddenError, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { entitlementsFrom, freeMonthState, getEntitlements } from "./entitlements";
import type { Tier } from "./plans";

/** A change of plan that needs the Occupi team, because money or given time is attached to the current one. */
export class TierChangeError extends Error {
  constructor() {
    super("Your plan is paid for. Ask us and we will move you.");
    this.name = "TierChangeError";
  }
}

/** A host may change plan alone while nothing is paid: before paying, during and just after the free month. */
export const canChooseTier = (plan: "FREE" | "PRO", freeMonth: "running" | "ended" | null) => plan === "FREE" || freeMonth !== null;

export async function chooseTier(actor: Actor, tier: Tier, now = new Date()): Promise<void> {
  if (actor.role !== "OWNER") throw new ForbiddenError("members:write");
  const { organizationId } = actor;
  await withTenant(actor, async (tx) => {
    await tx.$queryRaw`select pg_advisory_xact_lock(hashtext(${organizationId}))::text`;
    const sub = await tx.subscription.findUnique({ where: { organizationId } });
    const e = entitlementsFrom(sub, now);
    if (e.tier === tier) return;
    if (!canChooseTier(e.plan, freeMonthState(sub, now))) throw new TierChangeError();
    await tx.subscription.upsert({ where: { organizationId }, create: { organizationId, plan: "FREE", status: "ACTIVE", tier }, update: { tier } });
    await tx.auditLog.create({ data: { organizationId, actor: actor.userId, action: "tier.set", detail: { tier } } });
  });
}

/** Whether this business has the Pro-only features. */
export const limitsOf = async (organizationId: string) => (await getEntitlements(organizationId)).limits;
