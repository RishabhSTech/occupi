import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { getGuestInvoiceHtml, guestInvoiceState, issueGuestInvoice } from "@/lib/billing/guest-invoice";

type Ctx = { params: Promise<{ id: string }> };

/** `?view=1` opens the issued invoice; otherwise says whether one can be made. */
export async function GET(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  try {
    if (!request.nextUrl.searchParams.has("view")) return NextResponse.json(await guestInvoiceState(auth.actor, id));
    const html = await getGuestInvoiceHtml(auth.actor, id);
    if (!html) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    return new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const body = (await readJson(request)) as { buyerName?: unknown; buyerGstin?: unknown } | null;
  try {
    const text = (v: unknown) => (typeof v === "string" ? v : "");
    return NextResponse.json(await issueGuestInvoice(auth.actor, id, { buyerName: text(body?.buyerName), buyerGstin: text(body?.buyerGstin) }));
  } catch (error) {
    return errorResponse(error);
  }
}
