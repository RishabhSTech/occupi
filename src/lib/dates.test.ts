import { describe, expect, it } from "vitest";
import { differenceInNights, eachNight, isWeekendNight, parseISODate, toISODate, toUTCDate } from "./dates";

const d = parseISODate;

describe("dates", () => {
  it("counts the nights of a stay crossing a leap day", () => {
    expect(eachNight(d("2028-02-28"), d("2028-03-02")).map(toISODate)).toEqual([
      "2028-02-28",
      "2028-02-29",
      "2028-03-01",
    ]);
  });

  it("counts the nights of a stay crossing a year boundary", () => {
    expect(eachNight(d("2026-12-30"), d("2027-01-02")).map(toISODate)).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
    ]);
  });

  it("returns no nights for an empty or reversed range", () => {
    expect(eachNight(d("2027-01-05"), d("2027-01-05"))).toEqual([]);
    expect(eachNight(d("2027-01-06"), d("2027-01-05"))).toEqual([]);
  });

  it("treats only Friday and Saturday nights as weekend nights", () => {
    expect([d("2027-01-01"), d("2027-01-02")].every(isWeekendNight)).toBe(true); // Fri, Sat
    expect([d("2027-01-03"), d("2027-01-04"), d("2027-01-07")].some(isWeekendNight)).toBe(false);
  });

  it("normalises an instant to its UTC calendar date", () => {
    expect(toISODate(toUTCDate("2026-12-28T23:30:00+05:30"))).toBe("2026-12-28");
  });

  it("ignores time of day when counting nights", () => {
    expect(
      differenceInNights(new Date("2027-01-05T22:00:00Z"), new Date("2027-01-07T01:00:00Z")),
    ).toBe(2);
  });
});
