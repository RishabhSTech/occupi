import type { Prisma } from "@prisma/client";
import { operatingProperty } from "@/bo/lib/property/back-office";
import { buildStatement, monthRange, todayIn, type Statement } from "./build";

export type LoadedStatement = Statement & {
  business: string;
  /** The home owner this copy is for, when it is not the host's own. */
  owner: string | null;
  today: string;
  /** True when made-up homes from "test data" are in the figures. */
  hasSample: boolean;
};

/**
 * Reads one business's month. `tx` must already be scoped to the business; row-level security keeps it
 * there. Returns null when the owner asked for does not exist in this business.
 */
export async function loadStatement(
  tx: Prisma.TransactionClient,
  options: { organizationId: string; month: string; homeId?: string; ownerId?: string; includeSample?: boolean; now?: Date },
): Promise<LoadedStatement | null> {
  const { organizationId, month, homeId, ownerId, includeSample = true, now = new Date() } = options;
  const { from, to } = monthRange(month);

  const organization = await tx.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { name: true, legalName: true, timezone: true },
  });
  const owner = ownerId
    ? await tx.stakeholder.findUnique({ where: { id: ownerId }, select: { name: true, properties: { select: { propertyId: true, ownershipPercent: true } } } })
    : null;
  if (ownerId && !owner) return null;
  const shares = new Map(owner?.properties.map((p) => [p.propertyId, p.ownershipPercent === null ? null : Number(p.ownershipPercent)]));

  const homes = (
    await tx.property.findMany({
      where: { ...operatingProperty, ...(includeSample ? {} : { isSample: false }) },
      select: { id: true, name: true, isSample: true, _count: { select: { units: true } } },
      orderBy: { name: "asc" },
    })
  ).filter((p) => (!homeId || p.id === homeId) && (!owner || shares.has(p.id)));
  const ids = homes.map((h) => h.id);

  const transactions = await tx.transaction.findMany({
    where: { propertyId: { in: ids }, date: { gte: from, lte: to } },
    select: {
      propertyId: true, type: true, amount: true, date: true, status: true, description: true,
      category: { select: { name: true } },
      reservation: { select: { code: true, nights: true, source: true, guest: { select: { name: true } } } },
    },
  });
  const reservations = await tx.reservation.findMany({
    where: { propertyId: { in: ids }, status: { in: ["CONFIRMED", "COMPLETED"] }, checkIn: { lte: to }, checkOut: { gt: from } },
    select: { propertyId: true, checkIn: true, checkOut: true },
  });

  const day = (d: Date) => d.toISOString().slice(0, 10);
  const today = todayIn(organization.timezone, now);
  const statement = buildStatement({
    month,
    today,
    showGuests: !owner,
    homes: homes.map((h) => ({ id: h.id, name: h.name, units: h._count.units, sharePercent: shares.get(h.id) ?? null, sample: h.isSample })),
    stays: reservations.map((r) => ({ propertyId: r.propertyId, checkIn: day(r.checkIn), checkOut: day(r.checkOut) })),
    entries: transactions.map((t) => ({
      propertyId: t.propertyId,
      date: day(t.date),
      type: t.type,
      amount: Number(t.amount),
      category: t.category.name,
      description: t.description,
      unpaid: t.status === "PENDING" || t.status === "OVERDUE",
      booking: t.reservation
        ? { code: t.reservation.code, guest: t.reservation.guest.name, nights: t.reservation.nights, source: t.reservation.source }
        : null,
    })),
  });

  return {
    ...statement,
    business: organization.legalName || organization.name,
    owner: owner?.name ?? null,
    today,
    hasSample: homes.some((h) => h.isSample),
  };
}
