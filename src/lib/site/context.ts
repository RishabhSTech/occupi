import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { SITE_BASE_HEADER } from "@/lib/tenancy/paths";
import { ORG_SLUG_HEADER } from "@/lib/tenancy/request-headers";
import { resolvePublicOrg } from "@/lib/site/public";

/** The organization of the visited host. Any failure is the same 404, so a missing, suspended or reserved site look identical. */
export const getSiteOrg = cache(async () => {
  const slug = (await headers()).get(ORG_SLUG_HEADER);
  const org = slug ? await resolvePublicOrg(slug) : null;
  if (!org) notFound();
  return org;
});

/** What goes in front of this site's own links: "/s/<slug>", or "" on a business's own host. */
export async function getSiteBase(): Promise<string> {
  return (await headers()).get(SITE_BASE_HEADER) ?? "";
}

/** Keeps a brand colour that is a plain 6-digit hex and picks black or white text for it. */
export function brandStyle(hex: string): Record<string, string> {
  const safe = /^#[0-9a-f]{6}$/.test(hex) ? hex : "#1f6f5c";
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(safe.slice(i, i + 2), 16));
  const light = (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
  return { "--site-accent": safe, "--site-accent-fg": light ? "#0e1420" : "#ffffff" };
}
