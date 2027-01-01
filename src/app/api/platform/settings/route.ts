import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, readJson } from "@/lib/auth/api-guard";
import { authenticatePlatformRequest } from "@/lib/platform/auth";
import { SETTING_KEYS, saveSettings } from "@/lib/platform/settings";

const body = z.partialRecord(z.enum(SETTING_KEYS), z.string().max(500));

/** Saves keys. There is no GET: a saved value never leaves the server. */
export async function PUT(request: NextRequest) {
  const auth = await authenticatePlatformRequest(request);
  if (!auth.ok) return auth.response;
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    await saveSettings(auth.email, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
