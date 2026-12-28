import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse } from "@/lib/auth/api-guard";
import { getInvoice, getSupplier, renderInvoiceHtml } from "@/lib/billing/invoice";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  try {
    const invoice = await getInvoice(auth.actor, id);
    if (!invoice) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    return new NextResponse(renderInvoiceHtml(invoice, getSupplier()), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
