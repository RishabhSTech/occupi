import { z } from "zod";

/** The shapes a home's listing choices are saved in. Used to check what comes in and what is read back. */
export const highlightRows = z.array(z.object({ code: z.string().max(40), subtitle: z.string().trim().max(160).nullable() })).max(6);

export const thingRows = z
  .array(z.object({ group: z.enum(["HOUSE_RULES", "SAFETY_PROPERTY", "CANCELLATION"]), code: z.string().max(40), label: z.string().trim().min(1).max(160) }))
  .max(60);

export type HighlightRow = z.infer<typeof highlightRows>[number];
export type ThingRow = z.infer<typeof thingRows>[number];

export function readRows<T>(schema: z.ZodType<T[]>, value: unknown): T[] {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : [];
}
