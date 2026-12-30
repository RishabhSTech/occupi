const PASS_THROUGH = /^\/(admin|api|ical|_next|signin|start|favicon\.ico|robots\.txt|sitemap\.xml|icon\.png)(\/|$|\.)/;
/** Occupi's own marketing pages: a host's guests must not land on them from the host's address. */
const MARKETING_PATH = /^\/(about|contact|features|help|pricing|privacy)(\/|$)/;
const PROPERTY_PATH = /^\/p\/([a-z0-9][a-z0-9-]{0,80})$/;

/**
 * The internal path to serve for a public request, or null to leave it alone. The home page and
 * /p/<property> of an organization host become /site routes; the internal /site paths are never
 * reachable directly (they would show a site without a Host-derived organization).
 */
export function rewriteForSite(pathname: string, orgSlug: string | null): string | null {
  if (pathname === "/site" || pathname.startsWith("/site/")) return "/__not-found";
  if (!orgSlug || PASS_THROUGH.test(pathname)) return null;
  if (MARKETING_PATH.test(pathname)) return "/__not-found";
  if (pathname === "/") return "/site";
  const match = PROPERTY_PATH.exec(pathname);
  return match ? `/site/p/${match[1]}` : null;
}
