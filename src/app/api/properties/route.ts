import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { createProperty, listProperties } from "@/lib/property/properties";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json({ properties: await listProperties(auth.actor) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    const result = await createProperty(auth.actor, body as Parameters<typeof createProperty>[1]);
    if (!result.ok) {
      return NextResponse.json({ error: result.reason }, { status: result.reason === "SLUG_TAKEN" ? 409 : 400 });
    }
    return NextResponse.json({ property: result.property }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
