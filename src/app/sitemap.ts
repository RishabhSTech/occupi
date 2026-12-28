import type { MetadataRoute } from "next";
import { FEATURES } from "@/lib/marketing/features";
import { HELP_ARTICLES } from "@/lib/marketing/help";
import { marketingUrl } from "@/lib/marketing/url";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", "/features", ...FEATURES.map((f) => `/features/${f.slug}`), "/pricing", "/help", ...HELP_ARTICLES.map((a) => `/help/${a.slug}`), "/about", "/contact", "/privacy"];
  return paths.map((path) => ({ url: new URL(path, marketingUrl()).toString() }));
}
