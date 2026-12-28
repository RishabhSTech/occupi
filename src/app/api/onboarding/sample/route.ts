import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse } from "@/lib/auth/api-guard";
import { createSampleProperty, removeSampleData } from "@/lib/onboarding/sample";

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json(await createSampleProperty(auth.actor), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    await removeSampleData(auth.actor);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
