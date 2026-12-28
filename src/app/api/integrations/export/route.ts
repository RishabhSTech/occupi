import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { createOrRotateExportToken, getExportUrls, revokeExportToken } from "@/lib/ical/export";

const Body = z.object({ unitId: z.string().min(1), source: z.enum(["AIRBNB", "BOOKING_COM", "AGODA", "OTHER"]) });

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const propertyId = request.nextUrl.searchParams.get("propertyId");
  if (!propertyId) return NextResponse.json({ error: "INVALID_REQUEST", message: "propertyId is required" }, { status: 400 });
  try {
    return NextResponse.json({ links: await getExportUrls(auth.actor, propertyId) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const parsed = Body.safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    const link = await createOrRotateExportToken(auth.actor, parsed.data.unitId, parsed.data.source);
    return NextResponse.json({ path: link.path }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const parsed = Body.safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    await revokeExportToken(auth.actor, parsed.data.unitId, parsed.data.source);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
