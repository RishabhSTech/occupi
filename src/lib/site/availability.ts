import "server-only";
import { findAvailableUnitId } from "@/lib/booking/availability";
import { differenceInNights, MAX_STAY_NIGHTS, parseStrictISODate, toISODate, todayIST } from "@/lib/dates";
import { lockedPropertyIds } from "@/lib/billing/limits";
import { withTenant } from "@/lib/db/tenant";
import { quoteStay } from "@/lib/pricing/quote";
import type { Visibility } from "@/lib/site/public";

export type PublicResult<T> = { ok: true; data: T } | { ok: false; reason: "NOT_FOUND" | "INVALID" };
export type PublicQuote = { available: boolean; nightCount: number; subtotal: number; averageNightlyRate: number; cleaningFee: number; discount: number; taxes: number; total: number };

const MAX_RANGE_DAYS = 400;
const visible = ({ samples }: Visibility) => (samples ? { status: "ACTIVE" as const } : { status: "ACTIVE" as const, isSample: false });

/** Dates on which every unit of the property is taken. Dates only: never who or why. */
export async function publicBlockedDates(
  organizationId: string,
  propertySlug: string,
  fromRaw: unknown,
  toRaw: unknown,
  visibility: Visibility = {},
): Promise<PublicResult<string[]>> {
  const from = parseStrictISODate(fromRaw);
  const to = parseStrictISODate(toRaw);
  if (!from || !to || to < from || differenceInNights(from, to) > MAX_RANGE_DAYS) return { ok: false, reason: "INVALID" };
  return withTenant({ organizationId }, async (tx) => {
    const property = await tx.property.findFirst({ where: { slug: propertySlug, ...visible(visibility) }, select: { id: true } });
    if (!property || (await lockedPropertyIds(tx, organizationId)).has(property.id)) return { ok: false as const, reason: "NOT_FOUND" as const };
    const units = await tx.unit.findMany({ where: { propertyId: property.id }, select: { id: true } });
    if (units.length === 0) return { ok: true as const, data: [] };
    const nights = await tx.inventoryNight.findMany({
      where: { unitId: { in: units.map((u) => u.id) }, date: { gte: from, lte: to } },
      select: { date: true, unitId: true },
    });
    const byDate = new Map<string, Set<string>>();
    for (const n of nights) {
      const key = toISODate(n.date);
      byDate.set(key, (byDate.get(key) ?? new Set()).add(n.unitId));
    }
    const data = [...byDate.entries()].filter(([, set]) => set.size >= units.length).map(([date]) => date).sort();
    return { ok: true as const, data };
  });
}

export async function publicQuote(
  organizationId: string,
  propertySlug: string,
  checkInRaw: unknown,
  checkOutRaw: unknown,
  guests: unknown,
  now: Date = new Date(),
  visibility: Visibility = {},
): Promise<PublicResult<PublicQuote>> {
  const checkIn = parseStrictISODate(checkInRaw);
  const checkOut = parseStrictISODate(checkOutRaw);
  if (!checkIn || !checkOut || checkOut <= checkIn) return { ok: false, reason: "INVALID" };
  if (checkIn < todayIST(now) || differenceInNights(checkIn, checkOut) > MAX_STAY_NIGHTS) return { ok: false, reason: "INVALID" };
  if (typeof guests !== "number" || !Number.isInteger(guests) || guests < 1) return { ok: false, reason: "INVALID" };
  return withTenant({ organizationId }, async (tx) => {
    const property = await tx.property.findFirst({ where: { slug: propertySlug, ...visible(visibility) }, select: { id: true, maxGuests: true } });
    if (!property || (await lockedPropertyIds(tx, organizationId)).has(property.id)) return { ok: false as const, reason: "NOT_FOUND" as const };
    if (guests > property.maxGuests) return { ok: false as const, reason: "INVALID" as const };
    const unitId = await findAvailableUnitId(tx, property.id, checkIn, checkOut);
    const q = await quoteStay(tx, property.id, checkIn, checkOut);
    return {
      ok: true as const,
      data: {
        available: unitId !== null, nightCount: q.nightCount, subtotal: q.subtotal, averageNightlyRate: q.averageNightlyRate,
        cleaningFee: q.cleaningFee, discount: q.discount, taxes: q.taxes, total: q.total,
      },
    };
  });
}
