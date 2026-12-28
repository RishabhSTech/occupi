import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isoDate } from "@/lib/api/schemas";
import { authenticateRequest, errorResponse } from "@/lib/auth/api-guard";
import { quoteForActor } from "@/lib/pricing/quote";

const Query = z.object({ propertyId: z.string().min(1), checkIn: isoDate, checkOut: isoDate });

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const query = Query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) return NextResponse.json({ error: "INVALID_QUERY" }, { status: 400 });
  try {
    return NextResponse.json({ quote: await quoteForActor(auth.actor, query.data.propertyId, query.data.checkIn, query.data.checkOut) });
  } catch (error) {
    return errorResponse(error);
  }
}
