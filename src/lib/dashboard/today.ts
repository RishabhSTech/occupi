import "server-only";
import type { BookingSource, ReservationStatus } from "@prisma/client";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { addDays, toISODate, todayIST } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";

export type Stay = {
  reservationId: string; code: string; guestName: string; propertyName: string; unitName: string;
  checkIn: string; checkOut: string; guests: number; source: BookingSource; status: ReservationStatus;
};

const notOff = { status: { notIn: ["CANCELLED", "NO_SHOW"] as ReservationStatus[] } };
const include = { guest: { select: { name: true } }, property: { select: { name: true } }, unit: { select: { name: true } } } as const;

type Row = { id: string; code: string; checkIn: Date; checkOut: Date; adults: number; children: number; source: BookingSource; status: ReservationStatus; guest: { name: string }; property: { name: string }; unit: { name: string } };
const toStay = (r: Row): Stay => ({
  reservationId: r.id, code: r.code, guestName: r.guest.name, propertyName: r.property.name, unitName: r.unit.name,
  checkIn: toISODate(r.checkIn), checkOut: toISODate(r.checkOut), guests: r.adults + r.children, source: r.source, status: r.status,
});

/** The day's work, on the India calendar: arrivals, departures, who is staying, new enquiries and the next seven nights. */
export async function getToday(actor: Actor, now: Date = new Date(), opts: { withSample?: boolean } = {}) {
  assertCan(actor, "reservation:read");
  const today = todayIST(now);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const homes = opts.withSample ? {} : { isSample: false };
  const live = { ...notOff, property: homes };
  return withTenant(actor, async (tx) => {
    const [arrivals, departures, inHouse, newEnquiries, totalUnits, nights] = await Promise.all([
      tx.reservation.findMany({ where: { ...live, checkIn: today }, include, orderBy: { createdAt: "asc" } }),
      tx.reservation.findMany({ where: { ...live, checkOut: today }, include, orderBy: { createdAt: "asc" } }),
      tx.reservation.findMany({ where: { ...live, checkIn: { lt: today }, checkOut: { gt: today } }, include, orderBy: { checkOut: "asc" } }),
      tx.enquiry.count({ where: { status: "NEW" } }),
      tx.unit.count({ where: { property: { ...homes, status: { not: "ARCHIVED" } } } }),
      tx.inventoryNight.groupBy({
        by: ["date"],
        where: { date: { gte: week[0], lte: week[6] }, reservationId: { not: null }, unit: { property: homes } },
        _count: { _all: true },
      }),
    ]);
    const occupied = new Map(nights.map((n) => [toISODate(n.date), n._count._all]));
    return {
      date: toISODate(today),
      arrivals: arrivals.map(toStay),
      departures: departures.map(toStay),
      inHouse: inHouse.map(toStay),
      newEnquiries,
      weekOccupancy: week.map((d) => ({ date: toISODate(d), occupiedUnits: occupied.get(toISODate(d)) ?? 0, totalUnits })),
    };
  });
}
