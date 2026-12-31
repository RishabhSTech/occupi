import "server-only";
import { getSupplier, renderInvoiceHtml } from "@/lib/billing/invoice";
import { adminDb } from "@/lib/db/client";
import { assertPlatformAdmin } from "./guard";

/** Any business's invoice as a printable page, for the platform team. Null when there is no such invoice. */
export async function platformInvoiceHtml(adminEmail: string, invoiceId: string): Promise<string | null> {
  assertPlatformAdmin(adminEmail);
  const invoice = await adminDb.invoice.findUnique({ where: { id: invoiceId } });
  return invoice ? renderInvoiceHtml(invoice, getSupplier()) : null;
}
