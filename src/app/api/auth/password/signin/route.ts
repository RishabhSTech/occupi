import { NextResponse } from "next/server";
import { z } from "zod";
import { signInWithPassword } from "@/lib/auth/password";
import { signedInResponse } from "@/lib/auth/signed-in-response";

const Body = z.object({ email: z.string().max(320), password: z.string().max(1000) });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const result = await signInWithPassword(body.data.email, body.data.password);
  if (!result.ok) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  return signedInResponse(result.userId);
}
