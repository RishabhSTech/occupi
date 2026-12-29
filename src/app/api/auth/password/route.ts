import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, readJson } from "@/lib/auth/api-guard";
import { checkPassword, setPassword } from "@/lib/auth/password";
import { readSession, SESSION_COOKIE, verifiedByCodeWithin } from "@/lib/auth/session";

const Body = z.object({ password: z.string(), currentPassword: z.string().max(1000).optional() });
const CODE_IS_FRESH_MS = 15 * 60_000;

/**
 * Sets or changes the signed-in user's password. Needs an emailed code used in the last 15 minutes,
 * or the current password, so a borrowed session cannot take the account over.
 */
export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await readSession(token);
  if (!session) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  // Other sites cannot send JSON without a preflight.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ error: "INVALID_BODY" }, { status: 415 });
  const body = Body.safeParse(await readJson(request));
  if (!body.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });

  const { password, currentPassword } = body.data;
  const proven =
    (await verifiedByCodeWithin(token, CODE_IS_FRESH_MS)) ||
    (currentPassword !== undefined && (await checkPassword(session.userId, currentPassword)));
  if (!proven) return NextResponse.json({ error: "FORBIDDEN", message: "Sign in with an emailed code to change your password." }, { status: 403 });
  try {
    await setPassword(session.userId, password);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
