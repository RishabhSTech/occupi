import type { MetadataRoute } from "next";
import { AUDIENCES, FEATURES } from "@/components/marketing/content";

export default function sitemap(): MetadataRoute.Sitemap {
  const root = process.env.APP_ROOT_DOMAIN ?? "occupi.app";
  const base = `${root.includes("localhost") ? "http" : "https"}://${root}`;
  const paths = ["", "/features", ...FEATURES.map((f) => `/features/${f.slug}`), ...AUDIENCES.map((a) => `/for/${a.slug}`), "/pricing", "/about", "/contact", "/help", "/privacy", "/terms"];
  return paths.map((p) => ({ url: `${base}${p}` }));
}
