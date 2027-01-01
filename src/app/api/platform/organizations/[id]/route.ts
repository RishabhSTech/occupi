import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, readJson } from "@/lib/auth/api-guard";
import { MAX_SAVED_PROPERTIES } from "@/lib/billing/plans";
import { setFounding, setGstAddon, setPlan } from "@/lib/platform/actions";
import { authenticatePlatformRequest } from "@/lib/platform/auth";
import { setOrganizationStatus } from "@/lib/platform/organizations";

const body = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  reason: z.string().max(500).default(""),
  plan: z.enum(["FREE", "PRO"]).optional(),
  properties: z.number().int().min(1).max(MAX_SAVED_PROPERTIES).optional(),
  founding: z.boolean().optional(),
  gstAddon: z.boolean().optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticatePlatformRequest(request);
  if (!auth.ok) return auth.response;
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  const { id } = await params;
  try {
    if (parsed.data.status) await setOrganizationStatus(auth.email, id, parsed.data.status, parsed.data.reason);
    if (parsed.data.plan) await setPlan(auth.email, id, parsed.data.plan, { properties: parsed.data.properties });
    if (parsed.data.founding !== undefined) await setFounding(auth.email, id, parsed.data.founding);
    if (parsed.data.gstAddon !== undefined) await setGstAddon(auth.email, id, parsed.data.gstAddon);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
