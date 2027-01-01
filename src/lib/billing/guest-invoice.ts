import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { assertCan, NotFoundError, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { cleanGstin, GST_HIGH_RATE, GST_LOW_RATE, gstRateFor, isGstin } from "@/lib/pricing/gst";
import { financialYearOf } from "./invoice";

/* The GST add-on: the host's GST details, and the invoices they issue to guests. */

export type GstSettings = { addon: boolean; legalName: string; gstin: string; gstAddress: string };

const settingsSelect = { legalName: true, gstin: true, gstAddress: true } as const;

async function settingsTx(tx: Prisma.TransactionClient, organizationId: string): Promise<GstSettings> {
  const sub = await tx.subscription.findUnique({ where: { organizationId }, select: { gstAddon: true } });
  const org = await tx.organization.findUniqueOrThrow({ where: { id: organizationId }, select: settingsSelect });
  return { addon: sub?.gstAddon ?? false, ...org };
}

export async function getGstSettings(actor: Actor): Promise<GstSettings> {
  assertCan(actor, "property:write");
  return withTenant(actor, (tx) => settingsTx(tx, actor.organizationId));
}

/** An empty GSTIN stops GST on new prices. With one, the name and address on the invoice are needed too. */
export async function saveGstSettings(actor: Actor, input: { legalName: string; gstin: string; gstAddress: string }): Promise<GstSettings> {
  assertCan(actor, "property:write");
  const data = { legalName: input.legalName.trim(), gstin: cleanGstin(input.gstin), gstAddress: input.gstAddress.trim() };
  if (data.legalName.length > 120) throw new Error("The business name can be at most 120 characters.");
  if (data.gstAddress.length > 300) throw new Error("The address can be at most 300 characters.");
  if (data.gstin && !isGstin(data.gstin)) throw new Error("That GSTIN doesn't look right. It has 15 characters, like 23ABCDE1234F1Z5.");
  if (data.gstin && (!data.legalName || !data.gstAddress)) throw new Error("Add the business name and address printed on your GST certificate.");
  return withTenant(actor, async (tx) => {
    const current = await settingsTx(tx, actor.organizationId);
    if (!current.addon) throw new Error("The GST add-on is not switched on for your business.");
    const org = await tx.organization.update({ where: { id: actor.organizationId }, data, select: settingsSelect });
    return { addon: true, ...org };
  });
}

export type InvoiceLine = { ratePercent: number; taxablePaise: number; cgstPaise: number; sgstPaise: number };

const line = (ratePercent: number, taxablePaise: number, gstPaise: number): InvoiceLine => {
  const cgstPaise = Math.ceil(gstPaise / 2);
  return { ratePercent, taxablePaise, cgstPaise, sgstPaise: gstPaise - cgstPaise };
};

/**
 * The taxed lines of a booking. When the booking already has tax on it, that exact tax is split back into
 * the two rates. When it has none (an amount typed by hand), the amount is read as including GST.
 */
export function invoiceLines(totalPaise: number, taxPaise: number, nights: number): InvoiceLine[] {
  const low = GST_LOW_RATE * 100;
  const high = GST_HIGH_RATE * 100;
  if (taxPaise <= 0) {
    const rate = gstRateFor(totalPaise / 100 / Math.max(1, nights) / (1 + GST_LOW_RATE));
    const taxable = Math.round(totalPaise / (1 + rate));
    return [line(rate * 100, taxable, totalPaise - taxable)];
  }
  const taxable = totalPaise - taxPaise;
  const atHigh = Math.round((taxPaise - GST_LOW_RATE * taxable) / (GST_HIGH_RATE - GST_LOW_RATE));
  // Tax is rounded to whole rupees, so a few rupees either side still means a single rate.
  const slack = 1_000;
  if (atHigh <= slack) return [line(low, taxable, taxPaise)];
  if (atHigh >= taxable - slack) return [line(high, taxable, taxPaise)];
  const atLow = taxable - atHigh;
  const lowTax = Math.round(atLow * GST_LOW_RATE);
  return [line(low, atLow, lowTax), line(high, atHigh, taxPaise - lowTax)];
}

export type GuestInvoiceData = {
  supplier: { legalName: string; tradeName: string; gstin: string; address: string };
  buyer: { name: string; gstin: string; phone: string; email: string };
  stay: { bookingCode: string; property: string; place: string; checkIn: string; checkOut: string; nights: number };
  lines: InvoiceLine[];
  totalPaise: number;
};

export type GuestInvoiceState =
  | { state: "off" }
  | { state: "blocked"; reason: string }
  | { state: "ready"; inclusive: boolean }
  | { state: "issued"; number: string };

const OTA_COLLECTS: Partial<Record<string, string>> = { AIRBNB: "Airbnb", AGODA: "Agoda" };

async function bookingTx(tx: Prisma.TransactionClient, reservationId: string) {
  const booking = await tx.reservation.findUnique({
    where: { id: reservationId },
    include: {
      guest: { select: { name: true, phone: true, email: true } },
      property: { select: { name: true, city: true, state: true, isSample: true } },
    },
  });
  if (!booking) throw new NotFoundError("Reservation");
  return booking;
}

function blockedReason(booking: Awaited<ReturnType<typeof bookingTx>>, gst: GstSettings): string | null {
  if (!gst.gstin || !gst.legalName || !gst.gstAddress) return "Add your GSTIN and business address under Settings, GST.";
  if (booking.property.isSample) return "This is test data, so no invoice is made.";
  if (booking.status !== "CONFIRMED" && booking.status !== "COMPLETED") return "Only a confirmed or completed booking can be invoiced.";
  const site = OTA_COLLECTS[booking.source];
  if (site) return `${site} collects this payment, so no invoice is made here.`;
  if (Number(booking.total) <= 0) return "Add the booking amount first.";
  return null;
}

export async function guestInvoiceState(actor: Actor, reservationId: string): Promise<GuestInvoiceState> {
  assertCan(actor, "reservation:write");
  return withTenant(actor, async (tx): Promise<GuestInvoiceState> => {
    const booking = await bookingTx(tx, reservationId);
    const existing = await tx.guestInvoice.findFirst({ where: { reservationId }, select: { number: true } });
    if (existing) return { state: "issued", number: existing.number };
    const gst = await settingsTx(tx, actor.organizationId);
    if (!gst.addon) return { state: "off" };
    const reason = blockedReason(booking, gst);
    return reason ? { state: "blocked", reason } : { state: "ready", inclusive: Number(booking.taxes) <= 0 };
  });
}

const buyerSchema = z.object({ buyerName: z.string().trim().max(120).default(""), buyerGstin: z.string().max(40).default("") });

/** Issues the invoice once. Asking again returns the one already issued. */
export async function issueGuestInvoice(actor: Actor, reservationId: string, input: z.input<typeof buyerSchema> = {}, now = new Date()): Promise<{ number: string }> {
  assertCan(actor, "reservation:write");
  const parsed = buyerSchema.parse(input);
  const buyerGstin = cleanGstin(parsed.buyerGstin);
  if (buyerGstin && !isGstin(buyerGstin)) throw new Error("The guest's GSTIN doesn't look right.");
  return withTenant(actor, async (tx) => {
    // One at a time for a business, so the serial numbers run without gaps or repeats.
    await tx.$queryRaw`select pg_advisory_xact_lock(hashtext(${actor.organizationId + "|guest-invoice"}))::text`;
    const existing = await tx.guestInvoice.findFirst({ where: { reservationId }, select: { number: true } });
    if (existing) return { number: existing.number };

    const booking = await bookingTx(tx, reservationId);
    const gst = await settingsTx(tx, actor.organizationId);
    if (!gst.addon) throw new Error("The GST add-on is not switched on for your business.");
    const reason = blockedReason(booking, gst);
    if (reason) throw new Error(reason);

    const org = await tx.organization.findUniqueOrThrow({ where: { id: actor.organizationId }, select: { name: true } });
    const financialYear = financialYearOf(now);
    const last = await tx.guestInvoice.aggregate({ where: { financialYear }, _max: { sequence: true } });
    const sequence = (last._max.sequence ?? 0) + 1;
    // A GST serial number can be 16 characters at most.
    const number = `INV/${financialYear.slice(2)}/${String(sequence).padStart(4, "0")}`;
    const totalPaise = Math.round(Number(booking.total) * 100);
    const data: GuestInvoiceData = {
      supplier: { legalName: gst.legalName, tradeName: org.name, gstin: gst.gstin, address: gst.gstAddress },
      buyer: { name: parsed.buyerName || booking.guest.name, gstin: buyerGstin, phone: booking.guest.phone ?? "", email: booking.guest.email ?? "" },
      stay: {
        bookingCode: booking.code,
        property: booking.property.name,
        place: [booking.property.city, booking.property.state].filter(Boolean).join(", "),
        checkIn: booking.checkIn.toISOString().slice(0, 10),
        checkOut: booking.checkOut.toISOString().slice(0, 10),
        nights: booking.nights,
      },
      lines: invoiceLines(totalPaise, Math.round(Number(booking.taxes) * 100), booking.nights),
      totalPaise,
    };
    await tx.guestInvoice.create({
      data: { organizationId: actor.organizationId, reservationId, number, financialYear, sequence, data, issuedAt: now },
    });
    return { number };
  });
}

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const rupees = (paise: number) => `Rs ${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function renderGuestInvoiceHtml(number: string, issuedAt: Date, data: GuestInvoiceData): string {
  const { supplier, buyer, stay } = data;
  const ist = new Date(issuedAt.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  const cell = (v: string) => `<td style="text-align:right">${v}</td>`;
  const rows = data.lines
    .map((l) => `<tr><td>Accommodation (SAC 996311)</td>${cell(rupees(l.taxablePaise))}${cell(`${l.ratePercent / 2}%<br>${rupees(l.cgstPaise)}`)}${cell(`${l.ratePercent / 2}%<br>${rupees(l.sgstPaise)}`)}${cell(rupees(l.taxablePaise + l.cgstPaise + l.sgstPaise))}</tr>`)
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Invoice ${esc(number)}</title></head>
<body style="font-family:system-ui,sans-serif;max-width:720px;margin:2rem auto;padding:0 1rem">
<h1>Tax invoice</h1>
<p><strong>${esc(supplier.legalName)}</strong>${supplier.tradeName !== supplier.legalName ? ` (${esc(supplier.tradeName)})` : ""}<br>${esc(supplier.address)}<br>GSTIN: ${esc(supplier.gstin)}</p>
<p>Invoice no: <strong>${esc(number)}</strong><br>Date: ${ist}<br>Booking: ${esc(stay.bookingCode)}</p>
<p><strong>Billed to</strong><br>${esc(buyer.name)}${buyer.gstin ? `<br>GSTIN: ${esc(buyer.gstin)}` : ""}${buyer.phone ? `<br>${esc(buyer.phone)}` : ""}${buyer.email ? `<br>${esc(buyer.email)}` : ""}</p>
<p><strong>Stay</strong><br>${esc(stay.property)}<br>${esc(stay.checkIn)} to ${esc(stay.checkOut)}, ${stay.nights} ${stay.nights === 1 ? "night" : "nights"}<br>Place of supply: ${esc(stay.place || "the property")}</p>
<table style="width:100%;border-collapse:collapse" border="1" cellpadding="6">
<tr><th>Description</th><th>Taxable value</th><th>CGST</th><th>SGST</th><th>Amount</th></tr>
${rows}
<tr><td colspan="4"><strong>Total</strong></td>${cell(`<strong>${rupees(data.totalPaise)}</strong>`)}</tr>
</table>
<p style="margin-top:3rem;text-align:right">For ${esc(supplier.legalName)}<br><br><br>Authorised signatory</p>
</body></html>`;
}

export async function getGuestInvoiceHtml(actor: Actor, reservationId: string): Promise<string | null> {
  assertCan(actor, "reservation:write");
  const row = await withTenant(actor, (tx) => tx.guestInvoice.findFirst({ where: { reservationId } }));
  return row ? renderGuestInvoiceHtml(row.number, row.issuedAt, row.data as unknown as GuestInvoiceData) : null;
}
