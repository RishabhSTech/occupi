import { type NextRequest, NextResponse } from "next/server";
import { isCrossOrigin } from "@/lib/auth/origin";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { rewriteForSite } from "@/lib/site/routing";
import { canonicalRedirect } from "@/lib/tenancy/canonical";
import { buildOrgHeaders, ORG_SLUG_HEADER } from "@/lib/tenancy/request-headers";

/**
 * Resolves the organization from the Host header (never from client headers) and
 * sends visitors without a session cookie to /signin. This is an optimistic
 * check only; the real authorisation is in src/lib/auth/guards.ts.
 * It also serves each organization's public site (its home and property pages).
 */
export function proxy(request: NextRequest) {
  const rootDomain = process.env.APP_ROOT_DOMAIN;
  if (!rootDomain) throw new Error("APP_ROOT_DOMAIN is not set");

  const host = request.headers.get("host");
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/") && isCrossOrigin(request.method, request.headers.get("origin"), host)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  const canonical = canonicalRedirect(host, pathname, rootDomain, process.env.VERCEL_ENV);
  if (canonical) return NextResponse.redirect(`${canonical}${search}`, 308);

  if (request.nextUrl.pathname.startsWith("/admin") && !request.cookies.get(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/signin", request.url));
  }

  const headers = buildOrgHeaders(host, rootDomain, request.headers);
  const target = rewriteForSite(request.nextUrl.pathname, headers.get(ORG_SLUG_HEADER));
  if (target) {
    const url = request.nextUrl.clone();
    url.pathname = target;
    return NextResponse.rewrite(url, { request: { headers } });
  }
  headers.set("x-pathname", request.nextUrl.pathname); // for nav highlighting; always overwritten here
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
