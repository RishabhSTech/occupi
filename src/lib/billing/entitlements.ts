import "server-only";
import type { Prisma } from "@prisma/client";
import { withTenant } from "@/lib/db/tenant";
import { type Limits, type PlanId, PLANS } from "./plans";

/** Thrown when an action would go over the organization's plan. Routes turn it into HTTP 402. */
export class LimitError extends Error {
  constructor(public readonly limit: keyof Limits | "unpaid") {
    super(`Plan limit reached: ${limit}`);
    this.name = "LimitError";
  }
}

export type Entitlements = {
  plan: PlanId;
  status: "FREE" | "ACTIVE" | "PAST_DUE" | "CANCELED";
  limits: Limits;
  founding: boolean;
  periodEnd: Date | null;
};

const DAY = 86_400_000;
export const PAST_DUE_GRACE_DAYS = 7;

/** What an organization may do right now. The only place a plan turns into limits. */
export async function getEntitlements(organizationId: string, now: Date = new Date()): Promise<Entitlements> {
  return withTenant({ organizationId }, (tx) => getEntitlementsTx(tx, organizationId, now));
}

/** Same answer, read inside the caller transaction. */
export async function getEntitlementsTx(tx: Prisma.TransactionClient, organizationId: string, now: Date = new Date()): Promise<Entitlements> {
  return entitlementsFrom(await tx.subscription.findUnique({ where: { organizationId } }), now);
}

export type SubscriptionRow = { plan: string; status: "ACTIVE" | "PAST_DUE" | "CANCELED"; currentPeriodEnd: Date | null; paidProperties: number; founding: boolean; freeMonthEndsAt?: Date | null };

/** "running" or "ended" while the free first month is all the business has had; null once it pays or is given more time. */
export function freeMonthState(sub: SubscriptionRow | null, now: Date = new Date()): "running" | "ended" | null {
  if (!sub?.freeMonthEndsAt || sub.status === "CANCELED" || !sub.currentPeriodEnd) return null;
  if (sub.currentPeriodEnd > sub.freeMonthEndsAt) return null;
  return sub.freeMonthEndsAt > now ? "running" : "ended";
}

/** The rule itself, for a subscription row already in hand. */
export function entitlementsFrom(sub: SubscriptionRow | null, now: Date = new Date()): Entitlements {
  if (!sub) return { plan: "FREE", status: "FREE", limits: PLANS.FREE.limits, founding: false, periodEnd: null };
  const end = sub.currentPeriodEnd;
  let pro = false;
  if (sub.plan === "PRO") {
    // Nothing ends a paid period automatically: it simply runs out (7 days of grace). No end date means an admin grant.
    if (sub.status === "ACTIVE" || sub.status === "PAST_DUE") pro = !end || now.getTime() - end.getTime() <= PAST_DUE_GRACE_DAYS * DAY;
    else if (sub.status === "CANCELED") pro = !!end && end.getTime() > now.getTime(); // cancelled at period end: paid time stays
  }
  const plan: PlanId = pro ? "PRO" : "FREE";
  const limits = pro ? { ...PLANS.PRO.limits, properties: sub.paidProperties } : PLANS.FREE.limits;
  return { plan, status: sub.status, limits, founding: sub.founding, periodEnd: end };
}
