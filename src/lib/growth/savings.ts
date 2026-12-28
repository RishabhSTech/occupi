import "server-only";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { addDays, todayIST } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";

export const SAVINGS_PERCENT = 15;

/** What direct bookings of the last 90 days probably saved in travel-site fees. An estimate, labelled as one on screen. */
export async function savingsEstimate(actor: Actor, now: Date = new Date()): Promise<{ directRevenue: number; estimatedSaved: number; percent: number }> {
  assertCan(actor, "reservation:read");
  const since = addDays(todayIST(now), -90);
  const sum = await withTenant(actor, (tx) =>
    tx.reservation.aggregate({
      _sum: { total: true },
      where: { source: "DIRECT", status: { notIn: ["CANCELLED", "NO_SHOW"] }, checkIn: { gte: since }, property: { isSample: false } },
    }),
  );
  const directRevenue = Number(sum._sum.total ?? 0);
  return { directRevenue, estimatedSaved: Math.round((directRevenue * SAVINGS_PERCENT) / 100), percent: SAVINGS_PERCENT };
}
