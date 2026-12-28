import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { getBranding, updateBranding } from "@/lib/tenancy/branding";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json({ branding: await getBranding(auth.actor) });
  } catch (error) {
    return errorResponse(error);
  }
}

const Body = z.object({
  name: z.string(), tagline: z.string(), brandColor: z.string(), contactPhone: z.string(), contactEmail: z.string(), whatsapp: z.string(),
});

export async function PATCH(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const parsed = Body.safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    return NextResponse.json({ branding: await updateBranding(auth.actor, parsed.data) });
  } catch (error) {
    return errorResponse(error);
  }
}
