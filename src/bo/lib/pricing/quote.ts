import "server-only";
import type { DynamicPricing } from "@prisma/client";
import { currentMembership, db } from "@/bo/lib/db";
import { loadDynamicContext as contextFor, quoteStay, toEditorSettings } from "@/lib/pricing/quote";

export { toEditorSettings };

/** Demand and gap-night context for one home, the same one bookings are priced with. */
export async function loadDynamicContext(propertyId: string, from: Date, to: Date, _row?: DynamicPricing | null) {
  void _row;
  const membership = await currentMembership();
  if (!membership) return null;
  return db.$transaction((tx) => contextFor(tx, membership.organizationId, propertyId, from, to));
}

export async function quoteProperty(property: { id: string }, checkIn: Date, checkOut: Date, opts: { taxRate?: number; cleaningFee?: number } = {}) {
  return db.$transaction((tx) => quoteStay(tx, property.id, checkIn, checkOut, opts));
}
