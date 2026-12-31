import { type NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/auth/api-guard";
import { authenticatePlatformRequest } from "@/lib/platform/auth";
import { platformInvoiceHtml } from "@/lib/platform/invoices";

/** One invoice as a printable page, for the platform team. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticatePlatformRequest(request);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  try {
    const html = await platformInvoiceHtml(auth.email, id);
    if (html === null) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    return new NextResponse(html, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
