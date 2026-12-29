import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyOtp } from "@/lib/auth/otp";
import { signedInResponse } from "@/lib/auth/signed-in-response";

const Body = z.object({ email: z.string(), code: z.string() });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });

  const result = await verifyOtp(body.data.email, body.data.code);
  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: result.reason === "TOO_MANY_ATTEMPTS" ? 429 : 400 });
  }

  return signedInResponse(result.userId, { emailVerified: true, extra: { isNewUser: result.isNewUser } });
}
