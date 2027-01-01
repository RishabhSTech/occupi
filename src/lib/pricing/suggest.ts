/**
 * A suggested price for each free night, with the reason in plain words. Pure: facts come in,
 * suggestions come out. Nothing here changes a price; the host does that by choosing Use.
 */
import { DEMAND_HIGH_LABEL, DEMAND_LOW_LABEL, GAP_NIGHT_LABEL } from "./engine";
import type { Holiday } from "./holidays";

export const SUGGEST_NIGHTS = 90;
/** Suggestions move in steps of this many rupees, and smaller changes are not worth showing. */
const STEP = 50;

export type SuggestNight = {
  date: string;
  /** What a guest would pay for this night today. */
  price: number;
  /** Labels of the rules already in that price. */
  rules: string[];
  /** The host typed a price for this night, so it is left alone. */
  typed: boolean;
};

export type Suggestion = { date: string; current: number; suggested: number; percent: number; reasons: string[] };

export type SuggestInput = {
  today: string;
  /** From today, in order. */
  nights: SuggestNight[];
  /** Booked or blocked dates, reaching a few days either side. */
  occupied: Set<string>;
  holidays: Holiday[];
  /** Dates the host's own date rules (holiday, busy, range) already price. */
  ruled: Set<string>;
  /** A suggestion is never below this, and never above `highest`. */
  lowest: number;
  highest: number | null;
  /** Price the host said no to, by date. */
  skipped: Map<string, number>;
};

const DAY = 86_400_000;
const shift = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
const round = (value: number) => Math.round(value / STEP) * STEP;

export function suggestPrices(input: SuggestInput): Suggestion[] {
  const { today, occupied, holidays, ruled, lowest, highest, skipped } = input;
  const found: Suggestion[] = [];

  for (const night of input.nights) {
    const { date, price } = night;
    if (night.typed || occupied.has(date) || price <= 0) continue;

    const daysOut = Math.round((Date.parse(date) - Date.parse(today)) / DAY);
    const has = (label: string) => night.rules.some((r) => r.startsWith(label));
    const around = [-3, -2, -1, 1, 2, 3].filter((d) => occupied.has(shift(date, d))).length;
    let percent = 0;
    const reasons: string[] = [];

    const holiday = ruled.has(date) ? undefined : holidays.find((h) => date >= h.from && date <= h.to);
    if (holiday) {
      percent += holiday.lift;
      reasons.push(holiday.name);
    }

    const before = occupied.has(shift(date, -1));
    const after = occupied.has(shift(date, 1));
    const oneNight = before && after;
    const twoNights = (before && !after && occupied.has(shift(date, 2))) || (after && !before && occupied.has(shift(date, -2)));

    if (oneNight || twoNights) {
      if (!holiday && !has(GAP_NIGHT_LABEL)) {
        percent -= 15;
        reasons.push(oneNight ? "One free night between two stays" : "Two free nights between two stays");
      }
    } else if (around >= 4) {
      if (!has(DEMAND_HIGH_LABEL)) {
        percent += 10;
        reasons.push(`${around} of the 6 nights around it are booked`);
      }
    } else if (around <= 1 && daysOut <= 10 && !holiday && !has(DEMAND_LOW_LABEL)) {
      percent -= 10;
      const away = daysOut === 0 ? "it is tonight" : `it is ${daysOut} ${daysOut === 1 ? "day" : "days"} away`;
      reasons.push(`${around === 0 ? "No" : "Only 1"} night around it is booked and ${away}`);
    }

    if (!percent) continue;
    let suggested = round(price * (1 + percent / 100));
    if (percent < 0) suggested = Math.max(suggested, Math.ceil(lowest));
    else if (highest !== null) suggested = Math.min(suggested, Math.floor(highest));
    const moved = suggested - price;
    // The limits must never turn a rise into a drop, or the other way round.
    if (Math.abs(moved) < STEP || Math.sign(moved) !== Math.sign(percent)) continue;
    if (skipped.get(date) === suggested) continue;
    found.push({ date, current: price, suggested, percent: Math.round((moved * 100) / price), reasons });
  }
  return found;
}
