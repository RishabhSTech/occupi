import { NextResponse } from "next/server";
import { z } from "zod";
import { guardApi, inScope, outOfScope } from "@/bo/lib/auth/guards";
import { BOOKING_WRITE_ROLES } from "@/bo/lib/auth/roles";
import { db } from "@/bo/lib/db";
import { previewGuestEmail, sendGuestEmail } from "@/bo/lib/notifications/guest-email";
import { isGuestTemplate, type GuestTemplateKey } from "@/lib/email/guest";

const gone = () => NextResponse.json({ error: "That booking no longer exists." }, { status: 404 });

/** What the chosen email would look like, and whether it can be sent. */
export async function GET(request: Request, { params }: RouteContext<"/api/admin/reservations/[id]/email">) {
  const { id } = await params;
  const auth = await guardApi(BOOKING_WRITE_ROLES, "You don't have permission to email guests.");
  if ("error" in auth) return auth.error;
  const requested = new URL(request.url).searchParams.get("template");
  const preview = await previewGuestEmail(id, isGuestTemplate(requested) ? requested : undefined);
  if (!preview) return gone();
  if (!inScope(auth.scope, preview.propertyId)) return outOfScope();
  return NextResponse.json(preview);
}

const schema = z.object({ template: z.custom<GuestTemplateKey>(isGuestTemplate, "Choose an email.") });

export async function POST(request: Request, { params }: RouteContext<"/api/admin/reservations/[id]/email">) {
  const { id } = await params;
  const auth = await guardApi(BOOKING_WRITE_ROLES, "You don't have permission to email guests.");
  if ("error" in auth) return auth.error;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose an email." }, { status: 400 });
  if (auth.scope) {
    const booking = await db.reservation.findUnique({ where: { id }, select: { propertyId: true } });
    if (!booking) return gone();
    if (!inScope(auth.scope, booking.propertyId)) return outOfScope();
  }
  const result = await sendGuestEmail({ reservationId: id, template: parsed.data.template, user: auth.user });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ sent: true, to: result.to, subject: result.subject });
}
