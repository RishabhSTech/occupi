import { NextResponse } from "next/server";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { ACTIVE_ORG_COOKIE, activeOrgCookieOptions } from "@/lib/tenancy/paths";

/** Ends the session on this browser. The cookie must be cleared with the same domain it was set with. */
export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  response.cookies.set(ACTIVE_ORG_COOKIE, "", { ...activeOrgCookieOptions(), maxAge: 0 });
  return response;
}
