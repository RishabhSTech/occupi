import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse } from "@/lib/auth/api-guard";
import { getChecklist } from "@/lib/onboarding/checklist";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json({ checklist: await getChecklist(auth.actor) });
  } catch (error) {
    return errorResponse(error);
  }
}
