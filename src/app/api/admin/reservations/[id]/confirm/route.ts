import { NextResponse } from "next/server";
import { db } from "@/bo/lib/db";
import { guardApi, inScope, outOfScope } from "@/bo/lib/auth/guards";
import { BOOKING_WRITE_ROLES } from "@/bo/lib/auth/roles";
import { confirmReservation } from "@/bo/lib/booking/create-reservation";
import { sendConfirmation } from "@/bo/lib/notifications/guest-email";

/**
 * There's no payment gateway wired up right now - bookings come in as
 * requests (PENDING) and someone on the team has to actually reach the
 * guest and arrange payment before a stay is confirmed. This is that step:
 * it flips the reservation to CONFIRMED and emails the guest their confirmation.
 */
export async function POST(
  _request: Request,
  { params }: RouteContext<"/api/admin/reservations/[id]/confirm">,
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Reservation id is required." }, { status: 400 });
  }
  const auth = await guardApi(BOOKING_WRITE_ROLES, "You don't have permission to change bookings.");
  if ("error" in auth) return auth.error;
  const { user, scope } = auth;

  const reservation = await db.reservation.findUnique({
    where: { id },
    select: { id: true, code: true, status: true, propertyId: true },
  });
  if (!reservation) {
    return NextResponse.json({ error: "That booking no longer exists." }, { status: 404 });
  }
  if (!inScope(scope, reservation.propertyId)) return outOfScope();
  if (reservation.status !== "PENDING") {
    return NextResponse.json(
      { error: "Only a pending booking request can be confirmed." },
      { status: 409 },
    );
  }

  await confirmReservation(reservation.id);

  await db.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: "RESERVATION_CONFIRMED",
      entityType: "Reservation",
      entityId: reservation.id,
      reservationId: reservation.id,
      summary: `${reservation.code} confirmed by ${user.name}`,
    },
  });

  const email = await sendConfirmation(reservation.id, user);
  return NextResponse.json({ status: "CONFIRMED", email });
}
