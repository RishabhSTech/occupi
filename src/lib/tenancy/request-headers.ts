import { orgSlugFromHost } from "@/lib/tenancy/host";

export const ORG_SLUG_HEADER = "x-org-slug";

/**
 * Headers to forward to the app: a copy of `incoming` where `x-org-slug` is
 * derived only from the Host header. Any client-supplied value is discarded, so
 * the header can be trusted downstream.
 */
export function buildOrgHeaders(host: string | null, rootDomain: string, incoming: Headers): Headers {
  const headers = new Headers(incoming);
  headers.delete(ORG_SLUG_HEADER);
  const slug = orgSlugFromHost(host, rootDomain);
  if (slug) headers.set(ORG_SLUG_HEADER, slug);
  return headers;
}
