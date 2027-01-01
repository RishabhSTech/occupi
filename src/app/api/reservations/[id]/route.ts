import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendConfirmation } from "@/bo/lib/notifications/guest-email";
import { isoDate } from "@/lib/api/schemas";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { cancelReservation, confirmReservation, getReservation, updateReservationDates } from "@/lib/booking/reservations";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json({ reservation: await getReservation(auth.actor, (await params).id) });
  } catch (error) {
    return errorResponse(error);
  }
}

const Patch = z.union([
  z.object({ action: z.enum(["confirm", "cancel"]), notifyGuest: z.boolean().optional() }),
  z.object({ checkIn: isoDate, checkOut: isoDate }),
]);

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const body = Patch.safeParse(await readJson(request));
  if (!body.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  const { id } = await params;
  try {
    if ("action" in body.data) {
      if (body.data.action === "confirm") {
        const before = await getReservation(auth.actor, id);
        const reservation = await confirmReservation(auth.actor, id);
        const email = body.data.notifyGuest && before.status === "PENDING" ? await sendConfirmation(id, { id: auth.actor.userId, name: "Team" }) : null;
        return NextResponse.json({ reservation, email });
      }
      const cancelled = await cancelReservation(auth.actor, id);
      return NextResponse.json({ cancelled, reservation: await getReservation(auth.actor, id) });
    }
    return NextResponse.json({ reservation: await updateReservationDates(auth.actor, id, body.data.checkIn, body.data.checkOut) });
  } catch (error) {
    return errorResponse(error);
  }
}
