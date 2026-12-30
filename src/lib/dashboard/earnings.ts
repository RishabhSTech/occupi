import "server-only";
import type { BookingSource } from "@prisma/client";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { todayIST } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";

const month = (base: Date, shift: number) => new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + shift, 1));

/** Booking value by the month of check-in (three back, this one, two ahead), this month's occupancy and where bookings came from. */
export async function getEarnings(actor: Actor, now: Date = new Date()) {
  assertCan(actor, "property:write");
  const today = todayIST(now);
  const months = [-3, -2, -1, 0, 1, 2].map((n) => month(today, n));
  const [start, end] = [months[0], month(today, 3)];
  const [thisMonth, nextMonth] = [month(today, 0), month(today, 1)];
  return withTenant(actor, async (tx) => {
    const [stays, units, sold] = await Promise.all([
      tx.reservation.findMany({ where: { status: { notIn: ["CANCELLED", "NO_SHOW"] }, checkIn: { gte: start, lt: end } }, select: { checkIn: true, nights: true, total: true, source: true } }),
      tx.unit.count({ where: { property: { status: { not: "ARCHIVED" } } } }),
      tx.inventoryNight.count({ where: { date: { gte: thisMonth, lt: nextMonth }, reservationId: { not: null } } }),
    ]);
    const key = (d: Date) => d.toISOString().slice(0, 7);
    const rows = months.map((m) => {
      const inMonth = stays.filter((s) => key(s.checkIn) === key(m));
      return { month: key(m), current: key(m) === key(today), bookings: inMonth.length, nights: inMonth.reduce((n, s) => n + s.nights, 0), value: inMonth.reduce((n, s) => n + Number(s.total), 0) };
    });
    const bySource = new Map<BookingSource, number>();
    for (const s of stays) bySource.set(s.source, (bySource.get(s.source) ?? 0) + Number(s.total));
    const days = Math.round((nextMonth.getTime() - thisMonth.getTime()) / 86_400_000);
    return {
      months: rows,
      current: rows.find((r) => r.current)!,
      occupancy: units === 0 ? 0 : Math.round((sold / (units * days)) * 100),
      sources: [...bySource.entries()].map(([source, value]) => ({ source, value })).sort((a, b) => b.value - a.value),
    };
  });
}
