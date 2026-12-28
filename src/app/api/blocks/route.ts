import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isoDate } from "@/lib/api/schemas";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { blockDates, unblockDates } from "@/lib/booking/blocks";

const Range = z.object({ propertyId: z.string().min(1), unitId: z.string().min(1).optional(), from: isoDate, to: isoDate });
const Block = Range.extend({ reason: z.string().trim().min(1) });

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const body = Block.safeParse(await readJson(request));
  if (!body.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    const result = await blockDates(auth.actor, body.data);
    if (result.ok) return NextResponse.json({ nights: result.nights }, { status: 201 });
    const status = result.reason === "CONFLICT" ? 409 : result.reason === "NOT_FOUND" ? 404 : 400;
    return NextResponse.json({ error: result.reason }, { status });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const body = Range.safeParse(await readJson(request));
  if (!body.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    return NextResponse.json(await unblockDates(auth.actor, body.data));
  } catch (error) {
    return errorResponse(error);
  }
}
