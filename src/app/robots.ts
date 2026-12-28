import type { MetadataRoute } from "next";
import { marketingUrl } from "@/lib/marketing/url";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/platform", "/api/", "/ical/"] }, sitemap: new URL("/sitemap.xml", marketingUrl()).toString() };
}
