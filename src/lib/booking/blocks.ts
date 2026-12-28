import "server-only";
import { Prisma } from "@prisma/client";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { differenceInNights, eachNight, MAX_BLOCK_NIGHTS, toUTCDate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";

export type BlockResult = { ok: true; nights: number } | { ok: false; reason: "CONFLICT" | "NOT_FOUND" | "INVALID_RANGE" };

type Range = { propertyId: string; unitId?: string; from: Date; to: Date };

/** Units a block applies to: the named unit, or every unit of the property. Null when the property or unit is not visible. */
async function targetUnits(tx: Prisma.TransactionClient, r: Range): Promise<string[] | null> {
  const units = await tx.unit.findMany({
    where: { propertyId: r.propertyId, ...(r.unitId ? { id: r.unitId } : {}) },
    select: { id: true },
  });
  if (units.length === 0) return null;
  return units.map((u) => u.id);
}

/** Blocks [from, to) on one unit or on every unit of the property. All nights or none. */
export async function blockDates(actor: Actor, input: Range & { reason: string }): Promise<BlockResult> {
  assertCan(actor, "block:write");
  if (differenceInNights(input.from, input.to) > MAX_BLOCK_NIGHTS) return { ok: false, reason: "INVALID_RANGE" };
  const nights = eachNight(input.from, input.to);
  if (nights.length === 0) return { ok: false, reason: "INVALID_RANGE" };
  try {
    return await withTenant(actor, async (tx) => {
      const unitIds = await targetUnits(tx, input);
      if (!unitIds) return { ok: false as const, reason: "NOT_FOUND" as const };
      const data = unitIds.flatMap((unitId) =>
        nights.map((date) => ({ organizationId: actor.organizationId, unitId, date, blockReason: input.reason })),
      );
      await tx.inventoryNight.createMany({ data });
      return { ok: true as const, nights: data.length };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, reason: "CONFLICT" };
    }
    throw error;
  }
}

/** Removes manual blocks in [from, to). Nights held by a reservation are never touched. */
export async function unblockDates(actor: Actor, input: Range): Promise<{ removed: number }> {
  assertCan(actor, "block:write");
  return withTenant(actor, async (tx) => {
    const unitIds = await targetUnits(tx, input);
    if (!unitIds) return { removed: 0 };
    const res = await tx.inventoryNight.deleteMany({
      where: {
        unitId: { in: unitIds },
        reservationId: null,
        feedId: null, // blocks placed by an OTA calendar sync are not the host's to remove
        date: { gte: toUTCDate(input.from), lt: toUTCDate(input.to) },
      },
    });
    return { removed: res.count };
  });
}
