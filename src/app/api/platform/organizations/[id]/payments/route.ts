import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, readJson } from "@/lib/auth/api-guard";
import { recordPayment } from "@/lib/platform/actions";
import { authenticatePlatformRequest } from "@/lib/platform/auth";

const body = z.object({ baseAmountPaise: z.number(), reference: z.string(), paidOn: z.coerce.date(), months: z.number(), properties: z.number(), tier: z.enum(["DIRECT", "PRO"]).optional() });

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticatePlatformRequest(request);
  if (!auth.ok) return auth.response;
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  const { id } = await params;
  try {
    return NextResponse.json(await recordPayment(auth.email, id, parsed.data), { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
