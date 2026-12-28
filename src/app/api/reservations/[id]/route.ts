import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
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
  z.object({ action: z.enum(["confirm", "cancel"]) }),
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
        return NextResponse.json({ reservation: await confirmReservation(auth.actor, id) });
      }
      const cancelled = await cancelReservation(auth.actor, id);
      return NextResponse.json({ cancelled, reservation: await getReservation(auth.actor, id) });
    }
    return NextResponse.json({ reservation: await updateReservationDates(auth.actor, id, body.data.checkIn, body.data.checkOut) });
  } catch (error) {
    return errorResponse(error);
  }
}
