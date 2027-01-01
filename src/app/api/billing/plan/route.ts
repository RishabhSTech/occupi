import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { chooseTier, TierChangeError } from "@/lib/billing/tier";

const body = z.object({ tier: z.enum(["DIRECT", "PRO"]) });

/** The owner moves between Direct and Pro, while nothing is paid for. */
export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    await chooseTier(auth.actor, parsed.data.tier);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof TierChangeError) return NextResponse.json({ error: "PAID", message: error.message }, { status: 409 });
    return errorResponse(error);
  }
}
