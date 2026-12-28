import "server-only";
import { db } from "@/lib/db/client";
import { isReservedSlug, normaliseSlug, validateSlug } from "./slug";

export type SlugStatus = "AVAILABLE" | "TAKEN" | "RESERVED" | "INVALID";

/** Yes or no only: whether an address can be used. Asks a database function, so no other organization's data is readable. */
export async function checkSlug(raw: string): Promise<{ status: SlugStatus; slug: string }> {
  const slug = normaliseSlug(raw);
  const v = validateSlug(raw);
  if (!v.ok) return { status: v.reason === "RESERVED" || isReservedSlug(slug) ? "RESERVED" : "INVALID", slug };
  const [{ taken }] = await db.$queryRaw<{ taken: boolean }[]>`select slug_taken(${v.slug}) as taken`;
  return { status: taken ? "TAKEN" : "AVAILABLE", slug: v.slug };
}
