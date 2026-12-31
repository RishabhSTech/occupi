import "server-only";
import { cache } from "react";
import { db } from "@/bo/lib/db";
import { syncLedger } from "@/bo/lib/finance/ledger";
import {
  addDays, addMonths, endOfMonthUTC, startOfMonthUTC, toISODate, todayUTC,
} from "@/bo/lib/dates";
import {
  buildMonthlySeries, buildPL, type TxWithCategory,
} from "@/bo/lib/finance/calculations";
import { onOperatingProperty, onOperatingUnit } from "@/bo/lib/property/back-office";
import {
  bucketKey, dayCount, periodBuckets, periodDateFilter, type Period,
} from "@/bo/lib/finance/period";

export type BellItem = { id: string; title: string; body: string; severity: string; link: string | null; createdAt: Date };

/**
 * What the top-bar bell and the Home alerts show: booking requests from the
 * website that nobody has answered, and imported emails that need a person.
 * Read from the records themselves, so they clear when the work is done.
 */
export const getUnreadNotifications = cache(async function getUnreadNotifications(limit = 8): Promise<BellItem[]> {
  const [requests, emails] = await Promise.all([
    db.enquiry.findMany({ where: { status: "NEW" }, orderBy: { createdAt: "desc" }, take: limit, include: { property: { select: { name: true } } } }),
    db.processedEmail.findMany({ where: { status: "NEEDS_REVIEW" }, orderBy: { receivedAt: "desc" }, take: limit }),
  ]);
  return [
    ...requests.map((r) => ({
      id: r.id,
      title: `Booking request from ${r.guestName}`,
      body: `${r.property.name}, ${toISODate(r.checkIn)} to ${toISODate(r.checkOut)}`,
      severity: "WARNING",
      link: "/admin/messages",
      createdAt: r.createdAt,
    })),
    ...emails.map((e) => ({
      id: e.id,
      title: "A booking email needs checking",
      body: e.subject,
      severity: "INFO",
      link: "/admin/messages",
      createdAt: e.receivedAt,
    })),
  ]
    .sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime())
    .slice(0, limit);
});

export type PortfolioKpis = {
  todayRevenue: number;
  occupancyPercent: number;
  adr: number;
  revPar: number;
  arrivalsToday: number;
  departuresToday: number;
  openIssues: number;
  pendingPaymentsAmount: number;
};

export async function getPortfolioKpis(): Promise<PortfolioKpis> {
  await syncLedger();
  const today = todayUTC();
  const tomorrow = addDays(today, 1);
  const monthStart = startOfMonthUTC(today);
  const monthEnd = endOfMonthUTC(today);

  const [
    todayRevenueAgg,
    unitCount,
    nightsThisMonth,
    monthReservations,
    arrivals,
    departures,
    openIssues,
    pendingPayments,
  ] = await Promise.all([
    db.transaction.aggregate({
      where: { type: "REVENUE", date: today, ...onOperatingProperty },
      _sum: { amount: true },
    }),
    db.unit.count({ where: onOperatingProperty }),
    db.inventoryNight.count({
      where: { date: { gte: monthStart, lte: monthEnd }, reservationId: { not: null }, ...onOperatingUnit },
    }),
    db.reservation.findMany({
      where: {
        status: { in: ["CONFIRMED", "COMPLETED"] },
        checkIn: { gte: monthStart, lte: monthEnd },
        ...onOperatingProperty,
      },
      select: { subtotal: true, nights: true },
    }),
    db.reservation.count({
      where: { checkIn: today, status: { in: ["CONFIRMED", "COMPLETED"] }, ...onOperatingProperty },
    }),
    db.reservation.count({
      where: { checkOut: today, status: { in: ["CONFIRMED", "COMPLETED"] }, ...onOperatingProperty },
    }),
    db.maintenanceTask.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] }, ...onOperatingProperty } }),
    db.transaction.aggregate({
      where: { status: { in: ["PENDING", "OVERDUE"] }, type: "EXPENSE", ...onOperatingProperty },
      _sum: { amount: true },
    }),
  ]);

  const daysInMonth = monthEnd.getUTCDate();
  const availableNights = unitCount * daysInMonth;
  const occupancyPercent =
    availableNights > 0 ? (nightsThisMonth / availableNights) * 100 : 0;

  const roomRevenue = monthReservations.reduce(
    (sum, r) => sum + Number(r.subtotal),
    0,
  );
  const soldNights = monthReservations.reduce((sum, r) => sum + r.nights, 0);
  const adr = soldNights > 0 ? roomRevenue / soldNights : 0;
  const revPar = availableNights > 0 ? roomRevenue / availableNights : 0;

  void tomorrow;

  return {
    todayRevenue: Number(todayRevenueAgg._sum.amount ?? 0),
    occupancyPercent,
    adr,
    revPar,
    arrivalsToday: arrivals,
    departuresToday: departures,
    openIssues,
    pendingPaymentsAmount: Number(pendingPayments._sum.amount ?? 0),
  };
}

export async function getRevenueSeries(monthsBack = 6) {
  await syncLedger();
  const today = todayUTC();
  const from = addMonths(startOfMonthUTC(today), -(monthsBack - 1));

  const txs = (await db.transaction.findMany({
    where: { date: { gte: from }, ...onOperatingProperty },
    include: { category: true },
  })) as TxWithCategory[];

  const months = Array.from({ length: monthsBack }, (_, i) =>
    startOfMonthUTC(addMonths(from, i)),
  );

  return buildMonthlySeries(txs, months);
}

export async function getOccupancySeries(monthsBack = 6) {
  const today = todayUTC();
  // Counted from the 1st: stepping back from the 31st would overshoot short months and repeat them.
  const thisMonth = startOfMonthUTC(today);
  const rangeStart = addMonths(thisMonth, -(monthsBack - 1));
  const rangeEnd = endOfMonthUTC(today);

  const [unitCount, nights] = await Promise.all([
    db.unit.count({ where: onOperatingProperty }),
    db.inventoryNight.findMany({
      where: {
        date: { gte: rangeStart, lte: rangeEnd },
        reservationId: { not: null },
        ...onOperatingUnit,
      },
      select: { date: true },
    }),
  ]);

  const nightsByMonth = new Map<string, number>();
  for (const { date } of nights) {
    const key = date.toISOString().slice(0, 7);
    nightsByMonth.set(key, (nightsByMonth.get(key) ?? 0) + 1);
  }

  const points: { month: string; occupancy: number }[] = [];
  for (let i = monthsBack - 1; i >= 0; i--) {
    const monthStart = addMonths(thisMonth, -i);
    const monthEnd = endOfMonthUTC(monthStart);
    const key = monthStart.toISOString().slice(0, 7);
    const available = unitCount * monthEnd.getUTCDate();
    points.push({
      month: key,
      occupancy: available > 0 ? ((nightsByMonth.get(key) ?? 0) / available) * 100 : 0,
    });
  }

  return points;
}

export async function getUpcomingReservations(limit = 6) {
  const today = todayUTC();
  return db.reservation.findMany({
    where: { checkIn: { gte: today }, status: "CONFIRMED", ...onOperatingProperty },
    include: {
      property: { select: { name: true } },
      guest: { select: { name: true } },
    },
    orderBy: { checkIn: "asc" },
    take: limit,
  });
}

export async function getTodayOperations() {
  const today = todayUTC();
  const [arrivals, departures, cleaning] = await Promise.all([
    db.reservation.findMany({
      where: { checkIn: today, status: { in: ["CONFIRMED", "COMPLETED"] }, ...onOperatingProperty },
      include: {
        property: { select: { name: true } },
        guest: { select: { name: true, phone: true } },
      },
    }),
    db.reservation.findMany({
      where: { checkOut: today, status: { in: ["CONFIRMED", "COMPLETED"] }, ...onOperatingProperty },
      include: {
        property: { select: { name: true } },
        guest: { select: { name: true } },
      },
    }),
    db.cleaningTask.findMany({
      where: { status: { not: "READY" }, scheduledDate: { lte: today }, ...onOperatingProperty },
      include: {
        property: { select: { name: true } },
        assignedTo: { select: { name: true } },
      },
      orderBy: { scheduledDate: "asc" },
      take: 8,
    }),
  ]);

  return { arrivals, departures, cleaning };
}

const CHANNEL_NAMES: Record<string, string> = { DIRECT: "Your website", AIRBNB: "Airbnb", BOOKING_COM: "Booking.com", AGODA: "Agoda", OTHER: "Other" };

/** One line per booking site whose calendar is linked. */
export async function getChannelHealth() {
  const feeds = await db.calendarFeed.findMany({ select: { source: true, status: true, lastSyncedAt: true } });
  const byChannel = new Map<string, { name: string; connected: number; total: number; errors: number; lastSync: Date | null }>();
  for (const feed of feeds) {
    const entry = byChannel.get(feed.source) ?? { name: CHANNEL_NAMES[feed.source] ?? feed.source, connected: 0, total: 0, errors: 0, lastSync: null };
    entry.total += 1;
    if (feed.status === "OK") entry.connected += 1;
    if (feed.status === "ERROR") entry.errors += 1;
    if (feed.lastSyncedAt && (!entry.lastSync || feed.lastSyncedAt > entry.lastSync)) entry.lastSync = feed.lastSyncedAt;
    byChannel.set(feed.source, entry);
  }
  return [...byChannel.entries()].map(([code, value]) => ({ code, ...value }));
}

/** Portfolio-wide P&L for the current month, derived from transactions. */
export async function getCurrentMonthPL() {
  await syncLedger();
  const today = todayUTC();
  const txs = (await db.transaction.findMany({
    where: {
      date: { gte: startOfMonthUTC(today), lte: endOfMonthUTC(today) },
      ...onOperatingProperty,
    },
    include: { category: true },
  })) as TxWithCategory[];

  return buildPL(txs);
}

export type PeriodStayMetrics = {
  occupancyPercent: number;
  adr: number;
  revPar: number;
  nightsSold: number;
  availableNights: number;
  occupancySeries: { month: string; occupancy: number }[];
};

/**
 * Occupancy, ADR and RevPAR over a reporting period, counted from the nights
 * actually sold inside it - a stay straddling the boundary only contributes
 * its in-period nights, at its average nightly room rate.
 */
export async function getPeriodStayMetrics(period: Period): Promise<PeriodStayMetrics> {
  const [unitCount, nights] = await Promise.all([
    db.unit.count({ where: onOperatingProperty }),
    db.inventoryNight.findMany({
      where: { date: periodDateFilter(period), reservationId: { not: null }, ...onOperatingUnit },
      select: { date: true, reservation: { select: { subtotal: true, nights: true } } },
    }),
  ]);

  const soldByBucket = new Map<string, number>();
  let roomRevenue = 0;
  for (const n of nights) {
    const key = bucketKey(n.date, period.bucket);
    soldByBucket.set(key, (soldByBucket.get(key) ?? 0) + 1);
    if (n.reservation && n.reservation.nights > 0) {
      roomRevenue += Number(n.reservation.subtotal) / n.reservation.nights;
    }
  }

  const occupancySeries = periodBuckets(period).map((start) => {
    const key = bucketKey(start, period.bucket);
    // Days of this bucket that fall inside the period (custom ranges can
    // start or end mid-month).
    const bucketEnd = period.bucket === "day" ? start : endOfMonthUTC(start);
    const from = start < period.from ? period.from : start;
    const to = bucketEnd > period.to ? period.to : bucketEnd;
    const available = unitCount * dayCount(from, to);
    return { month: key, occupancy: available > 0 ? ((soldByBucket.get(key) ?? 0) / available) * 100 : 0 };
  });

  const availableNights = unitCount * dayCount(period.from, period.to);
  return {
    occupancyPercent: availableNights > 0 ? (nights.length / availableNights) * 100 : 0,
    adr: nights.length > 0 ? roomRevenue / nights.length : 0,
    revPar: availableNights > 0 ? roomRevenue / availableNights : 0,
    nightsSold: nights.length,
    availableNights,
    occupancySeries,
  };
}
