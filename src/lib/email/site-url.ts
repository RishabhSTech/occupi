import { marketingUrl } from "@/lib/marketing/url";

/** A mail app on someone's phone cannot reach a developer's machine, so images fall back to the live site. */
const LIVE = "https://occupi.shrijantech.com";

/** Absolute address on the Occupi site, for links and images inside emails. */
export function appUrl(path: string): string {
  const base = marketingUrl();
  return new URL(path, base.hostname === "localhost" || base.hostname.endsWith(".localhost") ? LIVE : base).toString();
}
