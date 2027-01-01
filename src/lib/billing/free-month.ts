import "server-only";
import { Prisma, type Subscription } from "@prisma/client";

const addMonth = (d: Date) => {
  const r = new Date(d);
  r.setUTCMonth(r.getUTCMonth() + 1);
  return r;
};

/** Read with the business named, because a person may also see their own rows in other businesses. */
async function ownerIds(tx: Prisma.TransactionClient, organizationId: string) {
  const rows = await tx.membership.findMany({ where: { organizationId, role: "OWNER" }, select: { userId: true } });
  return rows.map((r) => r.userId);
}

/**
 * Whether a first property put live now would start the free month. Not for a business that has paid,
 * had it already, or had its time ended or given openly by the team, and once only per owner.
 */
export async function freeMonthAvailable(tx: Prisma.TransactionClient, organizationId: string, sub: Subscription | null): Promise<boolean> {
  if (sub?.freeMonthEndsAt || sub?.status === "CANCELED") return false;
  if (sub?.plan === "PRO" && !sub.currentPeriodEnd) return false;
  if (await tx.invoice.count({ where: { organizationId } })) return false;
  const owners = await ownerIds(tx, organizationId);
  if (owners.length === 0) return false;
  const [{ n }] = await tx.$queryRaw<{ n: number }[]>`select count(*)::int as n from free_month_claim where user_id in (${Prisma.join(owners)})`;
  return n === 0;
}

/** Gives the free month if the business can still have it. Call inside the transaction that puts the property live. */
export async function startFreeMonth(tx: Prisma.TransactionClient, organizationId: string, now: Date): Promise<void> {
  const sub = await tx.subscription.findUnique({ where: { organizationId } });
  if (!(await freeMonthAvailable(tx, organizationId, sub))) return;
  // Two businesses of one owner going live at once: only one of them gets a row back.
  const claimed = await tx.$queryRaw<{ user_id: string }[]>`
    insert into free_month_claim (user_id, business_id)
    select user_id, organization_id from membership where organization_id = ${organizationId} and role = 'OWNER'
    on conflict (user_id) do nothing returning user_id`;
  if (claimed.length === 0) return;
  // Time already given and still running (a referral month) is kept: the free month comes after it.
  const running = sub?.currentPeriodEnd && sub.currentPeriodEnd > now ? sub.currentPeriodEnd : null;
  const end = addMonth(running ?? now);
  const data = {
    plan: "PRO" as const,
    status: "ACTIVE" as const,
    currentPeriodEnd: end,
    freeMonthEndsAt: end,
    paidProperties: running ? Math.max(sub!.paidProperties, 1) : 1,
  };
  await tx.subscription.upsert({ where: { organizationId }, create: { organizationId, ...data }, update: data });
  await tx.auditLog.create({ data: { organizationId, actor: "system", action: "free_month.started", detail: { until: end.toISOString() } } });
}
