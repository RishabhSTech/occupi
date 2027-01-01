import "server-only";
import type { Prisma } from "@prisma/client";
import { getEntitlementsTx, LimitError } from "./entitlements";
import { startFreeMonth } from "./free-month";
import { MAX_SAVED_PROPERTIES } from "./plans";

export { MAX_SAVED_PROPERTIES };

const realProperties = { isSample: false, status: { not: "ARCHIVED" } } as const;
const liveProperties = { isSample: false, status: "ACTIVE" } as const;

/** Held for the rest of the transaction, so two concurrent changes cannot both see room for the last slot. */
const lockOrganization = (tx: Prisma.TransactionClient, organizationId: string) =>
  tx.$queryRaw`select pg_advisory_xact_lock(hashtext(${organizationId}))::text`;

/** Checks that adding `incoming` more saved properties or team members is allowed. */
export async function assertWithinLimit(
  tx: Prisma.TransactionClient,
  organizationId: string,
  kind: "properties" | "teamMembers",
  incoming = 1,
): Promise<void> {
  await lockOrganization(tx, organizationId);
  const max = kind === "properties" ? MAX_SAVED_PROPERTIES : (await getEntitlementsTx(tx, organizationId)).limits.teamMembers;
  const count = kind === "properties" ? await tx.property.count({ where: realProperties }) : await tx.membership.count();
  if (count + incoming > max) throw new LimitError(kind);
}

/**
 * A property may go live only while fewer are live than the business has paid for, except that a host's
 * first one starts a free month.
 */
export async function assertCanGoLive(tx: Prisma.TransactionClient, organizationId: string, propertyId: string): Promise<void> {
  await lockOrganization(tx, organizationId);
  const others = await tx.property.count({ where: { ...liveProperties, id: { not: propertyId } } });
  if (others === 0) await startFreeMonth(tx, organizationId, new Date());
  const { limits } = await getEntitlementsTx(tx, organizationId);
  if (others >= limits.properties) throw new LimitError("unpaid");
}

/** Live properties no longer paid for (newest first to go). They stay in the database with their calendars, but are not public. */
export async function lockedPropertyIds(tx: Prisma.TransactionClient, organizationId: string): Promise<Set<string>> {
  const { limits } = await getEntitlementsTx(tx, organizationId);
  const rows = await tx.property.findMany({ where: liveProperties, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true } });
  return new Set(rows.slice(limits.properties).map((r) => r.id));
}
