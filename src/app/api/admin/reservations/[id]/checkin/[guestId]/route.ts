import { type NextRequest, NextResponse } from "next/server";
import { errorResponse, authenticateRequest } from "@/lib/auth/api-guard";
import { can } from "@/lib/auth/permissions";
import { readGuestId, removeGuestId } from "@/lib/checkin/service";

type Context = { params: Promise<{ id: string; guestId: string }> };

async function host(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth;
  if (!can(auth.actor.role, "reservation:write")) return { ok: false as const, response: NextResponse.json({ error: "FORBIDDEN" }, { status: 403 }) };
  return auth;
}

/** ?photo=1 opens the ID photo; without it, the full ID number. */
export async function GET(request: NextRequest, { params }: Context) {
  const auth = await host(request);
  if (!auth.ok) return auth.response;
  const { id, guestId } = await params;
  try {
    const found = await readGuestId(auth.actor.organizationId, id, guestId);
    if (!found) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    const headers = { "cache-control": "private, no-store" };
    if (!request.nextUrl.searchParams.has("photo")) return NextResponse.json({ number: found.number }, { headers });
    if (!found.photo) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    return new NextResponse(found.photo.bytes, {
      headers: { ...headers, "content-type": found.photo.type, "content-disposition": `inline; filename="guest-id.${found.photo.ext}"`, "x-content-type-options": "nosniff" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const auth = await host(request);
  if (!auth.ok) return auth.response;
  const { id, guestId } = await params;
  try {
    await removeGuestId(auth.actor.organizationId, id, guestId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
