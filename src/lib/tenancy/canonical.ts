/**
 * The production deployment is also reachable on its *.vercel.app address, where the sign-in cookie
 * (scoped to the root domain) is refused by the browser. Pages there are sent to the root domain.
 * API and calendar paths are left alone: cron and calendar readers may not follow redirects.
 */
export function canonicalRedirect(host: string | null, path: string, rootDomain: string, vercelEnv: string | undefined): string | null {
  if (vercelEnv !== "production" || !host) return null;
  const hostname = host.toLowerCase().split(":")[0];
  if (!hostname.endsWith(".vercel.app") || rootDomain.toLowerCase().endsWith(".vercel.app")) return null;
  if (path.startsWith("/api/") || path.startsWith("/ical/")) return null;
  return `https://${rootDomain}${path}`;
}
