import { NextResponse } from "next/server";
import { z } from "zod";
import { requestOtp } from "@/lib/auth/otp";

const Body = z.object({ email: z.string() });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID_EMAIL" }, { status: 400 });

  const result = await requestOtp(body.data.email);
  if (result.ok) return NextResponse.json({ ok: true });
  return NextResponse.json({ error: result.reason }, { status: result.reason === "RATE_LIMITED" ? 429 : 400 });
}
