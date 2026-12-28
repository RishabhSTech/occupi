import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse } from "@/lib/auth/api-guard";
import { listNeedsReview } from "@/lib/mailbox/review";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json({ emails: await listNeedsReview(auth.actor) });
  } catch (error) {
    return errorResponse(error);
  }
}
