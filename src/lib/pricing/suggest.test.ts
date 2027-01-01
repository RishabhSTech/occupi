import { describe, expect, it } from "vitest";
import { suggestPrices, type SuggestInput, type SuggestNight } from "./suggest";

const date = (day: number) => new Date(Date.UTC(2027, 0, day)).toISOString().slice(0, 10);
const nights: SuggestNight[] = Array.from({ length: 40 }, (_, i) => ({ date: date(i + 2), price: 5000, rules: [], typed: false }));
const input = (over: Partial<SuggestInput> = {}): SuggestInput => ({
  today: date(2), nights, occupied: new Set(), holidays: [], ruled: new Set(),
  lowest: 4000, highest: null, skipped: new Map(), ...over,
});
const on = (found: ReturnType<typeof suggestPrices>, day: number) => found.find((s) => s.date === date(day));
const republic = { id: "r", name: "Republic Day weekend", from: date(23), to: date(25), lift: 20 };

describe("suggestPrices", () => {
  it("raises holiday nights, unless the host already has a rule for that date", () => {
    expect(on(suggestPrices(input({ holidays: [republic] })), 23)).toMatchObject({ current: 5000, suggested: 6000, percent: 20, reasons: ["Republic Day weekend"] });
    expect(on(suggestPrices(input({ holidays: [republic], ruled: new Set([date(23)]) })), 23)).toBeUndefined();
  });

  it("lowers a quiet night that is close, and not one far off", () => {
    const found = suggestPrices(input());
    expect(on(found, 5)).toMatchObject({ suggested: 4500, reasons: ["No night around it is booked and it is 3 days away"] });
    expect(on(found, 30)).toBeUndefined();
  });

  it("lowers a single free night between two stays", () => {
    const found = suggestPrices(input({ occupied: new Set([date(19), date(21)]) }));
    expect(on(found, 20)).toMatchObject({ suggested: 4250, reasons: ["One free night between two stays"] });
    expect(on(found, 19)).toBeUndefined();
  });

  it("raises a night whose neighbours are mostly booked", () => {
    // Booked two and three nights either side, free right next to it.
    const occupied = new Set([date(27), date(28), date(32), date(33)]);
    expect(on(suggestPrices(input({ occupied })), 30)).toMatchObject({ suggested: 5500, reasons: ["4 of the 6 nights around it are booked"] });
  });

  it("keeps to the host's limits and never turns a rise into a drop", () => {
    expect(on(suggestPrices(input({ lowest: 4800 })), 5)?.suggested).toBe(4800);
    expect(on(suggestPrices(input({ lowest: 5200 })), 5)).toBeUndefined();
    expect(on(suggestPrices(input({ holidays: [republic], highest: 4500 })), 23)).toBeUndefined();
    expect(on(suggestPrices(input({ holidays: [republic], highest: 5500 })), 23)?.suggested).toBe(5500);
  });

  it("leaves typed and booked nights alone, and stays quiet about a price already turned down", () => {
    const typed = nights.map((n) => (n.date === date(23) ? { ...n, typed: true } : n));
    expect(on(suggestPrices(input({ nights: typed, holidays: [republic] })), 23)).toBeUndefined();
    expect(on(suggestPrices(input({ occupied: new Set([date(23)]), holidays: [republic] })), 23)).toBeUndefined();
    expect(on(suggestPrices(input({ holidays: [republic], skipped: new Map([[date(23), 6000]]) })), 23)).toBeUndefined();
    expect(on(suggestPrices(input({ holidays: [republic], skipped: new Map([[date(23), 5500]]) })), 23)?.suggested).toBe(6000);
  });
});
