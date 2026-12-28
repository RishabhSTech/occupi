/** The address of the public marketing site, for canonical links, the sitemap and social cards. */
export function marketingUrl(): URL {
  const root = process.env.APP_ROOT_DOMAIN || "localhost:3000";
  const fallback = `${root.includes("localhost") ? "http" : "https"}://${root}`;
  try {
    return new URL(process.env.NEXT_PUBLIC_MARKETING_URL || fallback);
  } catch {
    return new URL("http://localhost:3000");
  }
}
