import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse } from "@/lib/auth/api-guard";
import { getBillingSummary } from "@/lib/billing/summary";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json(await getBillingSummary(auth.actor));
  } catch (error) {
    return errorResponse(error);
  }
}
