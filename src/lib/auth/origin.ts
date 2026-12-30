const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * True for a state-changing request that a browser says came from another host. The session cookie
 * is SameSite=Lax, which still sends it from sibling subdomains, so the Origin header is checked too.
 * Requests without an Origin (cron, curl) are not browser cross-site requests.
 */
export function isCrossOrigin(method: string, origin: string | null, host: string | null): boolean {
  if (SAFE.has(method.toUpperCase()) || origin === null) return false;
  try {
    return new URL(origin).host.toLowerCase() !== (host ?? "").toLowerCase();
  } catch {
    return true;
  }
}
