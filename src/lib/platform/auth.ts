import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import { readSession, SESSION_COOKIE } from "@/lib/auth/session";
import { adminDb } from "@/lib/db/client";
import { isPlatformAdmin } from "./guard";

/** Platform routes: signed-in user whose email is in PLATFORM_ADMIN_EMAILS, on any host. Everyone else gets 403 (401 when signed out). */
export async function authenticatePlatformRequest(request: NextRequest): Promise<{ ok: true; email: string } | { ok: false; response: NextResponse }> {
  const session = await readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return { ok: false, response: NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 }) };
  const user = await adminDb.user.findUnique({ where: { id: session.userId }, select: { email: true } });
  if (!user?.email || !isPlatformAdmin(user.email)) return { ok: false, response: NextResponse.json({ error: "FORBIDDEN" }, { status: 403 }) };
  return { ok: true, email: user.email };
}
