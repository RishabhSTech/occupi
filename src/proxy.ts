import { type NextRequest, NextResponse } from "next/server";
import { isCrossOrigin } from "@/lib/auth/origin";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { rewriteForSite } from "@/lib/site/routing";
import { canonicalRedirect } from "@/lib/tenancy/canonical";
import { ACTIVE_ORG_COOKIE, activeOrgCookieOptions, isSiteSlug, parseSitePath, SITE_BASE_HEADER } from "@/lib/tenancy/paths";
import { buildOrgHeaders, ORG_SLUG_HEADER } from "@/lib/tenancy/request-headers";

/**
 * Decides which business a request is about, and sends visitors without a session cookie to /signin.
 * A public site is named by its path (`/s/<slug>`), the dashboard and its API by the business cookie,
 * and a `<slug>.` host still works. x-org-slug is only ever set here, never taken from the client.
 * This is an optimistic check only; the real authorisation is in src/lib/auth/guards.ts.
 */
export function proxy(request: NextRequest) {
  const rootDomain = process.env.APP_ROOT_DOMAIN;
  if (!rootDomain) throw new Error("APP_ROOT_DOMAIN is not set");

  const host = request.headers.get("host");
  const { pathname, search } = request.nextUrl;
  const headers = buildOrgHeaders(host, rootDomain, request.headers);
  headers.delete(SITE_BASE_HEADER);
  const hostSlug = headers.get(ORG_SLUG_HEADER);
  const site = hostSlug ? null : parseSitePath(pathname);
  const path = site ? site.rest : pathname; // the path inside the business's own space

  if (path.startsWith("/api/") && isCrossOrigin(request.method, request.headers.get("origin"), host)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  const canonical = canonicalRedirect(host, pathname, rootDomain, process.env.VERCEL_ENV);
  if (canonical) return NextResponse.redirect(`${canonical}${search}`, 308);

  if (path.startsWith("/admin") && !request.cookies.get(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/signin", request.url));
  }

  if (site) {
    // /s/<slug>/admin: remember the business, then show the dashboard.
    if (path === "/admin" || path.startsWith("/admin/")) {
      const response = NextResponse.redirect(new URL(`${path}${search}`, request.url));
      response.cookies.set(ACTIVE_ORG_COOKIE, site.slug, activeOrgCookieOptions());
      return response;
    }
    headers.set(ORG_SLUG_HEADER, site.slug);
    headers.set(SITE_BASE_HEADER, site.base);
    const url = request.nextUrl.clone();
    url.pathname = (path.startsWith("/api/public/") ? path : rewriteForSite(path, site.slug)) ?? "/__not-found";
    return NextResponse.rewrite(url, { request: { headers } });
  }

  const dashboard = path === "/admin" || path.startsWith("/admin/") || (path.startsWith("/api/") && !path.startsWith("/api/public/"));
  if (!hostSlug && dashboard) {
    const chosen = request.cookies.get(ACTIVE_ORG_COOKIE)?.value;
    if (isSiteSlug(chosen)) headers.set(ORG_SLUG_HEADER, chosen);
  }

  const target = rewriteForSite(pathname, hostSlug);
  if (target) {
    const url = request.nextUrl.clone();
    url.pathname = target;
    return NextResponse.rewrite(url, { request: { headers } });
  }
  headers.set("x-pathname", pathname); // for nav highlighting; always overwritten here
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
