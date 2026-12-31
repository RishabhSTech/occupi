import { type NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/auth/api-guard";
import { authenticatePlatformRequest } from "@/lib/platform/auth";
import { invoicesCsv, istDay } from "@/lib/platform/insights";
import { getSnapshot } from "@/lib/platform/snapshot";

/** Every invoice as a spreadsheet file, for the accountant. */
export async function GET(request: NextRequest) {
  const auth = await authenticatePlatformRequest(request);
  if (!auth.ok) return auth.response;
  try {
    const { invoices } = await getSnapshot(auth.email);
    return new NextResponse(invoicesCsv(invoices), {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="occupi-invoices-${istDay(new Date())}.csv"`, "cache-control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
