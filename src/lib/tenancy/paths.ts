import { isReservedSlug } from "@/lib/tenancy/slug";

/**
 * A business's public site lives at `/s/<slug>` on the app's own domain, so it needs no DNS record
 * or certificate of its own. The dashboard stays at `/admin`; which business it shows is remembered
 * in a cookie, and `/s/<slug>/admin` is the link that chooses it. Membership is always checked on
 * the server, so the cookie can only pick among a person's own businesses.
 */
export const ACTIVE_ORG_COOKIE = "occupi_org";
export const SITE_BASE_HEADER = "x-site-base";

const LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

export function isSiteSlug(value: string | undefined | null): value is string {
  return !!value && LABEL.test(value) && !isReservedSlug(value);
}

/** Splits `/s/<slug>/<rest>`; null for any other path or a slug no business can have. */
export function parseSitePath(pathname: string): { slug: string; base: string; rest: string } | null {
  const match = /^\/s\/([^/]+)(\/.*)?$/.exec(pathname);
  if (!match || !isSiteSlug(match[1])) return null;
  return { slug: match[1], base: `/s/${match[1]}`, rest: match[2] ?? "/" };
}

/** Host-only and script-proof. It is not a credential: the session cookie is. */
export function activeOrgCookieOptions() {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 30 * 24 * 3600 };
}
