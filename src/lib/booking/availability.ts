import "server-only";
import type { Prisma } from "@prisma/client";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { eachNight, toISODate, toUTCDate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";

/** First unit of the property with every night in [checkIn, checkOut) free, or null. Runs inside the caller's transaction. */
export async function findAvailableUnitId(
  tx: Prisma.TransactionClient,
  propertyId: string,
  checkIn: Date,
  checkOut: Date,
): Promise<string | null> {
  if (eachNight(checkIn, checkOut).length === 0) return null;
  const units = await tx.unit.findMany({ where: { propertyId }, select: { id: true }, orderBy: { createdAt: "asc" } });
  if (units.length === 0) return null;
  const taken = await tx.inventoryNight.findMany({
    where: { unitId: { in: units.map((u) => u.id) }, date: { gte: toUTCDate(checkIn), lt: toUTCDate(checkOut) } },
    select: { unitId: true },
  });
  const takenUnits = new Set(taken.map((t) => t.unitId));
  return units.find((u) => !takenUnits.has(u.id))?.id ?? null;
}

export async function isPropertyAvailable(actor: Actor, propertyId: string, checkIn: Date, checkOut: Date): Promise<boolean> {
  assertCan(actor, "property:read");
  const unitId = await withTenant(actor, (tx) => findAvailableUnitId(tx, propertyId, checkIn, checkOut));
  return unitId !== null;
}

/** ISO dates in [from, to] (inclusive) on which every unit of the property is booked or blocked. */
export async function getBlockedDates(actor: Actor, propertyId: string, from: Date, to: Date): Promise<string[]> {
  assertCan(actor, "property:read");
  return withTenant(actor, async (tx) => {
    const units = await tx.unit.findMany({ where: { propertyId }, select: { id: true } });
    if (units.length === 0) return [];
    const nights = await tx.inventoryNight.findMany({
      where: { unitId: { in: units.map((u) => u.id) }, date: { gte: toUTCDate(from), lte: toUTCDate(to) } },
      select: { date: true, unitId: true },
    });
    const byDate = new Map<string, Set<string>>();
    for (const n of nights) {
      const key = toISODate(n.date);
      byDate.set(key, (byDate.get(key) ?? new Set()).add(n.unitId));
    }
    return [...byDate.entries()].filter(([, set]) => set.size >= units.length).map(([date]) => date).sort();
  });
}
