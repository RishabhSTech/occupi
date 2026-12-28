const MAX_LENGTH = 40;
const MIN_LENGTH = 3;

const RESERVED = new Set([
  "www", "app", "api", "admin", "auth", "static", "assets", "mail", "support", "help", "status", "blog", "docs", "occupi",
]);

/** Lowercase, accent-folded, `[a-z0-9-]` only, single hyphens, no leading/trailing hyphen, at most 40 chars. May return "". */
export function normaliseSlug(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-/, "")
    .slice(0, MAX_LENGTH)
    .replace(/-+$/, "");
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED.has(slug.toLowerCase());
}

export type SlugValidation = { ok: true; slug: string } | { ok: false; reason: "EMPTY" | "TOO_SHORT" | "RESERVED" };

export function validateSlug(input: string): SlugValidation {
  const slug = normaliseSlug(input);
  if (slug === "") return { ok: false, reason: "EMPTY" };
  if (slug.length < MIN_LENGTH) return { ok: false, reason: "TOO_SHORT" };
  if (isReservedSlug(slug)) return { ok: false, reason: "RESERVED" };
  return { ok: true, slug };
}
