import "server-only";
import { NotFoundError } from "@/lib/auth/permissions";
import { adminDb } from "@/lib/db/client";
import { assertPlatformAdmin } from "./guard";

const addMonths = (d: Date, n: number) => {
  const r = new Date(d);
  r.setUTCMonth(r.getUTCMonth() + n);
  return r;
};

/**
 * One free month for the business that referred `referredOrgId`, once per referred business.
 * Extends the paid period from the later of now and the current end; a Pro grant with no end date stays as it is.
 */
export async function grantReferralCredit(adminEmail: string, referredOrgId: string, now = new Date()): Promise<{ granted: boolean }> {
  const actor = assertPlatformAdmin(adminEmail);
  return adminDb.$transaction(async (tx) => {
    const referred = await tx.organization.findUnique({ where: { id: referredOrgId }, select: { id: true, referredById: true } });
    if (!referred) throw new NotFoundError("Organization");
    if (!referred.referredById) throw new Error("This business was not referred.");
    if (referred.referredById === referred.id) throw new Error("A business cannot refer itself.");
    await tx.$queryRaw`select pg_advisory_xact_lock(hashtext(${"referral|" + referred.id}))::text`;
    if (await tx.referralCredit.findUnique({ where: { referredId: referred.id } })) return { granted: false };
    const referrerId = referred.referredById;
    await tx.referralCredit.create({ data: { referrerId, referredId: referred.id, months: 1, grantedBy: actor } });
    const sub = await tx.subscription.findUnique({ where: { organizationId: referrerId } });
    const keepsNoEnd = sub?.plan === "PRO" && sub.status === "ACTIVE" && !sub.currentPeriodEnd;
    if (!keepsNoEnd) {
      const from = sub?.plan === "PRO" && sub.currentPeriodEnd && sub.currentPeriodEnd > now ? sub.currentPeriodEnd : now;
      const currentPeriodEnd = addMonths(from, 1);
      await tx.subscription.upsert({
        where: { organizationId: referrerId },
        // A referrer who never paid gets the free month for one property.
        create: { organizationId: referrerId, plan: "PRO", status: "ACTIVE", currentPeriodEnd, paidProperties: 1 },
        update: { plan: "PRO", status: "ACTIVE", currentPeriodEnd, canceledAt: null, paidProperties: sub?.paidProperties || 1 },
      });
    }
    await tx.auditLog.create({ data: { organizationId: referrerId, actor, action: "referral.granted", detail: { referred: referred.id, months: 1 } } });
    return { granted: true };
  });
}
