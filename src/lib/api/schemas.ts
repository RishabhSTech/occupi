import { z } from "zod";
import { parseISODate, toISODate } from "@/lib/dates";

function isRealDate(v: string): boolean {
  const parsed = parseISODate(v);
  return !Number.isNaN(parsed.getTime()) && toISODate(parsed) === v;
}

/** "YYYY-MM-DD" that is a real calendar date, parsed to UTC midnight. */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(isRealDate, "Not a real date")
  .transform((v) => parseISODate(v));
