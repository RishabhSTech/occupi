import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse } from "@/lib/auth/api-guard";
import { listEnquiries } from "@/lib/site/enquiry";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const status = request.nextUrl.searchParams.get("status");
  try {
    return NextResponse.json({ enquiries: await listEnquiries(auth.actor, status === "NEW" || status === "HANDLED" ? { status } : {}) });
  } catch (error) {
    return errorResponse(error);
  }
}
