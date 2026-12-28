import { type NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { buildOrgHeaders } from "@/lib/tenancy/request-headers";

/**
 * Resolves the organization from the Host header (never from client headers) and
 * sends visitors without a session cookie to /signin. This is an optimistic
 * check only; the real authorisation is in src/lib/auth/guards.ts.
 */
export function proxy(request: NextRequest) {
  const rootDomain = process.env.APP_ROOT_DOMAIN;
  if (!rootDomain) throw new Error("APP_ROOT_DOMAIN is not set");

  if (request.nextUrl.pathname.startsWith("/admin") && !request.cookies.get(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/signin", request.url));
  }

  const headers = buildOrgHeaders(request.headers.get("host"), rootDomain, request.headers);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
