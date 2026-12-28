import { isReservedSlug } from "@/lib/tenancy/slug";

const LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

/**
 * The organization slug in `<slug>.<rootDomain>`, or null when the host is not
 * exactly one valid, non-reserved label under the root domain (bare root,
 * localhost, IPs, foreign domains, nested subdomains, missing host).
 * `rootDomain` includes the port when there is one, e.g. "occupi.localhost:3000".
 */
export function orgSlugFromHost(host: string | null | undefined, rootDomain: string): string | null {
  if (!host) return null;
  const suffix = `.${rootDomain.toLowerCase()}`;
  const normalised = host.toLowerCase();
  if (!normalised.endsWith(suffix)) return null;

  const label = normalised.slice(0, -suffix.length);
  if (!LABEL.test(label)) return null;
  if (isReservedSlug(label)) return null;
  return label;
}
