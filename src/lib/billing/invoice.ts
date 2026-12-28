import "server-only";
import type { Invoice, Prisma } from "@prisma/client";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { GST_RATE_PERCENT } from "./plans";

const IST_OFFSET_MS = 5.5 * 3_600_000;
const norm = (s: string) => s.trim().toLowerCase();

/** GST on `baseAmountPaise`. CGST plus SGST inside the supplier's state, otherwise IGST; the parts always add up exactly. */
export function splitGst(baseAmountPaise: number, supplierState: string, buyerState: string) {
  const gst = Math.round((baseAmountPaise * GST_RATE_PERCENT) / 100);
  const sameState = norm(buyerState) !== "" && norm(buyerState) === norm(supplierState);
  const cgstPaise = sameState ? Math.ceil(gst / 2) : 0;
  const sgstPaise = sameState ? gst - cgstPaise : 0;
  const igstPaise = sameState ? 0 : gst;
  return { cgstPaise, sgstPaise, igstPaise, totalPaise: baseAmountPaise + gst };
}

/** "2026-27": the Indian financial year (1 April to 31 March, India time) containing `date`. */
export function financialYearOf(date: Date): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const start = ist.getUTCMonth() >= 3 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export type Supplier = { name: string; gstin: string; state: string; address: string };

export function getSupplier(): Supplier {
  return {
    name: process.env.SUPPLIER_NAME || "Occupi",
    gstin: process.env.SUPPLIER_GSTIN || "",
    state: process.env.SUPPLIER_STATE || "",
    address: process.env.SUPPLIER_ADDRESS || "",
  };
}

/**
 * Issues the invoice for a payment, inside the caller's tenant transaction. The same payment reference
 * returns the invoice it already has. The number comes from a platform-wide counter in the same transaction,
 * so a rolled-back payment leaves no gap.
 */
export async function issueInvoice(
  tx: Prisma.TransactionClient,
  organizationId: string,
  input: { paymentReference: string; baseAmountPaise: number; issuedAt: Date },
): Promise<{ id: string; number: string }> {
  await tx.$queryRaw`select pg_advisory_xact_lock(hashtext(${organizationId + "|" + input.paymentReference}))::text`;
  const existing = await tx.invoice.findUnique({ where: { organizationId_paymentReference: { organizationId, paymentReference: input.paymentReference } } });
  if (existing) return { id: existing.id, number: existing.number };

  const org = await tx.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { name: true, gstin: true, billingState: true } });
  const financialYear = financialYearOf(input.issuedAt);
  const [{ n }] = await tx.$queryRaw<{ n: number }[]>`select next_invoice_number(${financialYear}) as n`;
  const number = `OCC/${financialYear}/${String(n).padStart(6, "0")}`;
  const row = await tx.invoice.create({
    data: {
      organizationId, number, financialYear, baseAmountPaise: input.baseAmountPaise,
      ...splitGst(input.baseAmountPaise, getSupplier().state, org.billingState),
      paymentReference: input.paymentReference, buyerName: org.name, buyerGstin: org.gstin, buyerState: org.billingState, issuedAt: input.issuedAt,
    },
  });
  return { id: row.id, number: row.number };
}

export async function listInvoices(actor: Actor, take = 12) {
  assertCan(actor, "property:write");
  return withTenant(actor, (tx) => tx.invoice.findMany({ orderBy: { issuedAt: "desc" }, take }));
}

export async function getInvoice(actor: Actor, id: string): Promise<Invoice | null> {
  assertCan(actor, "property:write");
  return withTenant(actor, (tx) => tx.invoice.findUnique({ where: { id } }));
}

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const rupees = (paise: number) => `Rs ${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function renderInvoiceHtml(inv: Invoice, supplier: Supplier): string {
  const line = (label: string, paise: number) => (paise > 0 ? `<tr><td>${label}</td><td style="text-align:right">${rupees(paise)}</td></tr>` : "");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Invoice ${esc(inv.number)}</title></head>
<body style="font-family:system-ui,sans-serif;max-width:640px;margin:2rem auto;padding:0 1rem">
<h1>Tax invoice</h1>
<p><strong>${esc(supplier.name)}</strong><br>${esc(supplier.address)}<br>GSTIN: ${esc(supplier.gstin)}<br>State: ${esc(supplier.state)}</p>
<p>Invoice no: <strong>${esc(inv.number)}</strong><br>Date: ${inv.issuedAt.toISOString().slice(0, 10)}<br>Payment reference: ${esc(inv.paymentReference)}</p>
<p><strong>Billed to</strong><br>${esc(inv.buyerName)}<br>${inv.buyerGstin ? `GSTIN: ${esc(inv.buyerGstin)}<br>` : ""}State: ${esc(inv.buyerState || "not given")}</p>
<table style="width:100%;border-collapse:collapse" border="1" cellpadding="6">
<tr><td>Occupi subscription (SAC 998314)</td><td style="text-align:right">${rupees(inv.baseAmountPaise)}</td></tr>
${line(`CGST ${GST_RATE_PERCENT / 2}%`, inv.cgstPaise)}${line(`SGST ${GST_RATE_PERCENT / 2}%`, inv.sgstPaise)}${line(`IGST ${GST_RATE_PERCENT}%`, inv.igstPaise)}
<tr><td><strong>Total</strong></td><td style="text-align:right"><strong>${rupees(inv.totalPaise)}</strong></td></tr>
</table></body></html>`;
}
