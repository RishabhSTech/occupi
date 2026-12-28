import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { markEnquiryHandled } from "@/lib/site/enquiry";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  if (!z.object({ status: z.literal("HANDLED") }).safeParse(await readJson(request)).success) {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }
  try {
    await markEnquiryHandled(auth.actor, (await params).id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
