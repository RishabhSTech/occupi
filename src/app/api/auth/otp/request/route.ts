import { NextResponse } from "next/server";
import { z } from "zod";
import { requestOtp } from "@/lib/auth/otp";
import { createRateLimiter } from "@/lib/site/rate-limit";

const Body = z.object({ email: z.string() });

// Codes are limited per email; this stops one caller mailing codes to many addresses (best effort, per server instance).
const allow = createRateLimiter({ limit: 20, windowMs: 3_600_000 });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID_EMAIL" }, { status: 400 });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (ip && !allow(ip)) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });

  const result = await requestOtp(body.data.email);
  if (result.ok) return NextResponse.json({ ok: true });
  return NextResponse.json({ error: result.reason }, { status: result.reason === "RATE_LIMITED" ? 429 : 400 });
}
