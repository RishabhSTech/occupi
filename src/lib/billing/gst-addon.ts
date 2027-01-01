import "server-only";
import type { Prisma } from "@prisma/client";

/** GST is charged to guests only when the business has the add-on and has entered its GSTIN. */
export async function gstChargedTx(tx: Prisma.TransactionClient, organizationId: string): Promise<boolean> {
  const sub = await tx.subscription.findUnique({ where: { organizationId }, select: { gstAddon: true } });
  if (!sub?.gstAddon) return false;
  const org = await tx.organization.findUnique({ where: { id: organizationId }, select: { gstin: true } });
  return Boolean(org?.gstin);
}
