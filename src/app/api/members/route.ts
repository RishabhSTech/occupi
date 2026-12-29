import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { addMember, listMembers } from "@/lib/tenancy/members";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json({ members: await listMembers(auth.actor) });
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
    await addMember(auth.actor, body as Parameters<typeof addMember>[1]);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
