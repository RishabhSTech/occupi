import "server-only";
import { adminDb } from "@/lib/db/client";
import { getEntitlements } from "@/lib/billing/entitlements";
import { periodOf } from "@/lib/mailbox/limits";
import { NotFoundError } from "@/lib/auth/permissions";
import { assertPlatformAdmin } from "./guard";

/** One row per organization: plan and usage counts only. Never guests, reservations or messages. */
export async function listOrganizations(adminEmail: string, now = new Date()) {
  assertPlatformAdmin(adminEmail);
  const orgs = await adminDb.organization.findMany({ orderBy: { createdAt: "desc" }, take: 500, select: { id: true, slug: true, name: true, status: true, createdAt: true, referredById: true } });
  return Promise.all(
    orgs.map(async (o) => {
      const [e, members, properties, live, usage] = await Promise.all([
        getEntitlements(o.id, now),
        adminDb.membership.count({ where: { organizationId: o.id } }),
        adminDb.property.count({ where: { organizationId: o.id, isSample: false, status: { not: "ARCHIVED" } } }),
        adminDb.property.count({ where: { organizationId: o.id, isSample: false, status: "ACTIVE" } }),
        adminDb.aiUsage.findUnique({ where: { organizationId_period: { organizationId: o.id, period: periodOf(now) } } }),
      ]);
      const referrerName = o.referredById ? (await adminDb.organization.findUnique({ where: { id: o.referredById }, select: { name: true } }))?.name ?? null : null;
      const credited = o.referredById ? (await adminDb.referralCredit.count({ where: { referredId: o.id } })) > 0 : false;
      return { referredBy: referrerName, referralCredited: credited, id: o.id, slug: o.slug, name: o.name, status: o.status, createdAt: o.createdAt, plan: e.plan, planStatus: e.status, founding: e.founding, members, properties, live, paidProperties: e.limits.properties, emailsThisMonth: usage?.emailsParsed ?? 0 };
    }),
  );
}

export async function setOrganizationStatus(adminEmail: string, organizationId: string, status: "ACTIVE" | "SUSPENDED", reason: string): Promise<void> {
  const actor = assertPlatformAdmin(adminEmail);
  if (status !== "ACTIVE" && status !== "SUSPENDED") throw new Error("Status must be ACTIVE or SUSPENDED.");
  await adminDb.$transaction(async (tx) => {
    const org = await tx.organization.findUnique({ where: { id: organizationId } });
    if (!org) throw new NotFoundError("Organization");
    await tx.organization.update({ where: { id: organizationId }, data: { status } });
    await tx.auditLog.create({ data: { organizationId, actor, action: "status.set", detail: { from: org.status, to: status, reason: reason.slice(0, 500) } } });
  });
}
