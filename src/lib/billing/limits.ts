import "server-only";
import type { Prisma } from "@prisma/client";
import { getEntitlementsTx, LimitError } from "./entitlements";

const realProperties = { isSample: false, status: { not: "ARCHIVED" } } as const;

/**
 * Checks that adding `incoming` more of something stays inside the plan. Takes a per-organization
 * advisory lock first, so two concurrent creates cannot both see room for the last slot.
 */
export async function assertWithinLimit(
  tx: Prisma.TransactionClient,
  organizationId: string,
  kind: "properties" | "teamMembers",
  incoming = 1,
): Promise<void> {
  await tx.$queryRaw`select pg_advisory_xact_lock(hashtext(${organizationId}))::text`;
  const { limits } = await getEntitlementsTx(tx, organizationId);
  const count = kind === "properties" ? await tx.property.count({ where: realProperties }) : await tx.membership.count();
  if (count + incoming > limits[kind]) throw new LimitError(kind);
}

/** The newest properties beyond the plan limit. They stay in the database with their calendars, but are not public and cannot go live. */
export async function lockedPropertyIds(tx: Prisma.TransactionClient, organizationId: string): Promise<Set<string>> {
  const { limits } = await getEntitlementsTx(tx, organizationId);
  const rows = await tx.property.findMany({ where: realProperties, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true } });
  return new Set(rows.slice(limits.properties).map((r) => r.id));
}
