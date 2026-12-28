import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { requestUpgrade } from "@/lib/billing/summary";

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as { note?: unknown } | null;
  try {
    await requestUpgrade(auth.actor, typeof body?.note === "string" ? body.note : "");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
