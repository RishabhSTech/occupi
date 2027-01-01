import { differenceInNights, MAX_STAY_NIGHTS, parseStrictISODate, todayIST } from "@/lib/dates";

export type SearchParams = Record<string, string | string[] | undefined>;
export type Stay = { checkIn: string; checkOut: string; guests: number; nights: number };

/** The dates a guest chose, read from the page address. Anything odd or in the past counts as no dates. */
export function readStay(params: SearchParams, now: Date = new Date()): Stay | null {
  const one = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  const from = parseStrictISODate(one("checkIn"));
  const to = parseStrictISODate(one("checkOut"));
  if (!from || !to || to <= from || from < todayIST(now)) return null;
  const nights = differenceInNights(from, to);
  if (nights > MAX_STAY_NIGHTS) return null;
  const guests = Number(one("guests") || "2");
  if (!Number.isInteger(guests) || guests < 1 || guests > 100) return null;
  return { checkIn: one("checkIn"), checkOut: one("checkOut"), guests, nights };
}

export const stayQuery = (stay: Stay | null) => (stay ? `?${new URLSearchParams({ checkIn: stay.checkIn, checkOut: stay.checkOut, guests: String(stay.guests) })}` : "");
