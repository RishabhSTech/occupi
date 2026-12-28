import "server-only";
import type { BookingSource } from "@prisma/client";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { addDays, parseStrictISODate, toISODate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";

export type Cell = { date: string; state: "FREE" | "BOOKED" | "BLOCKED"; source?: BookingSource | "ICAL"; reservationId?: string; label?: string; price?: number };
export type CalendarRow = { propertyId: string; propertyName: string; unitId: string; unitName: string; cells: Cell[] };

/** One row per unit, one cell per night. Guests appear by first name only; contact details never leave this function. */
export async function getCalendarGrid(actor: Actor, input: { from: string; days: number }): Promise<{ days: string[]; rows: CalendarRow[] }> {
  assertCan(actor, "property:read");
  const from = parseStrictISODate(input.from);
  if (!from) throw new Error("Enter a valid start date.");
  if (!Number.isInteger(input.days) || input.days < 1 || input.days > 62) throw new Error("Show between 1 and 62 days.");
  const days = Array.from({ length: input.days }, (_, i) => addDays(from, i));
  const last = days[days.length - 1];
  return withTenant(actor, async (tx) => {
    const units = await tx.unit.findMany({
      where: { property: { isSample: false, status: { not: "ARCHIVED" } } },
      select: { id: true, name: true, property: { select: { id: true, name: true, basePrice: true } } },
      orderBy: [{ property: { name: "asc" } }, { name: "asc" }],
    });
    const [nights, rates] = await Promise.all([
      tx.inventoryNight.findMany({
        where: { date: { gte: from, lte: last }, unitId: { in: units.map((u) => u.id) } },
        select: { unitId: true, date: true, blockReason: true, reservation: { select: { id: true, source: true, guest: { select: { name: true } } } }, feed: { select: { source: true } } },
      }),
      tx.dailyRate.findMany({ where: { date: { gte: from, lte: last }, propertyId: { in: [...new Set(units.map((u) => u.property.id))] } }, select: { propertyId: true, date: true, price: true } }),
    ]);
    const night = new Map(nights.map((n) => [`${n.unitId}|${toISODate(n.date)}`, n]));
    const rate = new Map(rates.map((r) => [`${r.propertyId}|${toISODate(r.date)}`, Number(r.price)]));
    return {
      days: days.map(toISODate),
      rows: units.map((u) => ({
        propertyId: u.property.id, propertyName: u.property.name, unitId: u.id, unitName: u.name,
        cells: days.map((d): Cell => {
          const date = toISODate(d);
          const n = night.get(`${u.id}|${date}`);
          if (n?.reservation) return { date, state: "BOOKED", source: n.reservation.source, reservationId: n.reservation.id, label: n.reservation.guest.name.split(" ")[0] };
          if (n?.feed) return { date, state: "BLOCKED", source: "ICAL", label: n.feed.source };
          if (n) return { date, state: "BLOCKED", label: n.blockReason ?? "Blocked" };
          return { date, state: "FREE", price: rate.get(`${u.property.id}|${date}`) ?? Number(u.property.basePrice) };
        }),
      })),
    };
  });
}
