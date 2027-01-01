import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { saveGstSettings } from "@/lib/billing/guest-invoice";

const Body = z.object({ legalName: z.string(), gstin: z.string(), gstAddress: z.string() });

export async function PATCH(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const parsed = Body.safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    return NextResponse.json({ settings: await saveGstSettings(auth.actor, parsed.data) });
  } catch (error) {
    return errorResponse(error);
  }
}
