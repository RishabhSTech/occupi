import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const root = process.env.APP_ROOT_DOMAIN ?? "occupi.app";
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/platform", "/api", "/ical"] }, sitemap: `${root.includes("localhost") ? "http" : "https"}://${root}/sitemap.xml` };
}
