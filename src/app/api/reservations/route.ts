import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isoDate } from "@/lib/api/schemas";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { createReservation, listReservations } from "@/lib/booking/reservations";

const Create = z.object({
  propertyId: z.string().min(1),
  unitId: z.string().min(1).optional(),
  checkIn: isoDate,
  checkOut: isoDate,
  adults: z.number().int().min(1),
  children: z.number().int().min(0).optional(),
  guest: z.object({ name: z.string(), email: z.string().nullish(), phone: z.string().nullish() }),
});

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const body = Create.safeParse(await readJson(request));
  if (!body.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    return NextResponse.json({ reservation: await createReservation(auth.actor, body.data) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

const Query = z.object({
  propertyId: z.string().optional(),
  status: z.enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED", "NO_SHOW"]).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const query = Query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) return NextResponse.json({ error: "INVALID_QUERY" }, { status: 400 });
  try {
    return NextResponse.json({ reservations: await listReservations(auth.actor, query.data) });
  } catch (error) {
    return errorResponse(error);
  }
}
