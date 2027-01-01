import { type NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/auth/api-guard";
import { MAX_PHOTO_BYTES } from "@/lib/checkin/ids";
import { removeGuestId, submitGuestId, getCheckin, type Scope } from "@/lib/checkin/service";
import { readBookingToken, readGroupToken } from "@/lib/email/booking-link";
import { createRateLimiter } from "@/lib/site/rate-limit";
import { clientIp, notFound } from "@/lib/site/request";

const allow = createRateLimiter({ limit: 30, windowMs: 600_000 });

/** The link is the permission: the booker's token, or the group token that can only add. */
function access(token: string): { organizationId: string; reservationId: string; scope: Scope } | null {
  const booker = readBookingToken(token);
  if (booker) return { ...booker, scope: "booker" };
  const group = readGroupToken(token);
  return group ? { ...group, scope: "group" } : null;
}

type Context = { params: Promise<{ token: string }> };

export async function POST(request: NextRequest, { params }: Context) {
  const found = access((await params).token);
  if (!found) return notFound();
  if (!allow(`${found.reservationId}:${clientIp(request)}`)) return NextResponse.json({ error: "TOO_MANY_REQUESTS", message: "Too many tries. Wait a few minutes." }, { status: 429 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_PHOTO_BYTES + 20_000) {
    return NextResponse.json({ error: "TOO_LARGE", message: "That file is over 4 MB. Send a smaller photo." }, { status: 413 });
  }
  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  const text = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  const file = form.get("photo");
  try {
    await submitGuestId(found.organizationId, found.reservationId, found.scope, {
      target: text("target") || undefined,
      name: text("name"),
      idType: text("idType"),
      idNumber: text("idNumber"),
      photo: file && typeof file !== "string" ? new Uint8Array(await file.arrayBuffer()) : null,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const found = access((await params).token);
  if (!found) return notFound();
  if (found.scope !== "booker") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const guestId = request.nextUrl.searchParams.get("guest") ?? "";
  try {
    const current = await getCheckin(found.organizationId, found.reservationId);
    if (!current?.open) return notFound();
    // A guest can remove the people they added, never themselves.
    if (current.guests.some((g) => g.id === guestId && !g.isPrimary)) await removeGuestId(found.organizationId, found.reservationId, guestId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
