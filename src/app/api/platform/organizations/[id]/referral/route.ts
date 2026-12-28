import { type NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/auth/api-guard";
import { authenticatePlatformRequest } from "@/lib/platform/auth";
import { grantReferralCredit } from "@/lib/platform/referrals";

/** Grants the referring business its month. `id` is the referred organization. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticatePlatformRequest(request);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  try {
    return NextResponse.json(await grantReferralCredit(auth.email, id));
  } catch (error) {
    return errorResponse(error);
  }
}
