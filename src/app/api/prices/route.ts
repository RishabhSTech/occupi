import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isoDate } from "@/lib/api/schemas";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { setSpecialPrice, setWeekendMarkup } from "@/lib/pricing/manage";

const Body = z.union([
  z.object({ propertyId: z.string().min(1), weekendPercent: z.number() }),
  z.object({ propertyId: z.string().min(1), first: isoDate, last: isoDate, price: z.number().nullable() }),
]);

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const body = Body.safeParse(await readJson(request));
  if (!body.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    const b = body.data;
    if ("weekendPercent" in b) await setWeekendMarkup(auth.actor, b.propertyId, b.weekendPercent);
    else await setSpecialPrice(auth.actor, b.propertyId, b.first, b.last, b.price);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
