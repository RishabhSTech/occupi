import { describe, expect, it } from "vitest";
import { collectedByMonth, csvCell, filterBusinesses, funnel, gstTotals, invoicesCsv, needsYou, renewals, totals } from "./insights";
import { sampleSnapshot } from "./sample";

const NOW = new Date("2026-06-20T06:00:00Z");
const data = sampleSnapshot(NOW);
const byName = (name: string) => data.businesses.find((b) => b.name === name)!;

describe("needsYou", () => {
  const todos = needsYou(data);
  const kinds = (name: string) => todos.filter((t) => t.businessId === byName(name).id).map((t) => t.kind);

  it("puts payment requests first and names why each business is listed", () => {
    expect(todos[0].kind).toBe("request");
    expect(kinds("Cedar Nest Stays")).toEqual(["request"]);
    expect(kinds("Hillside Rooms")).toEqual(["grace"]);
    expect(kinds("Palm Court Villas")).toEqual(["ending"]);
    expect(kinds("River Bend Cottages")).toEqual(["connection"]);
    expect(kinds("Lakeside Homestay")).toEqual(["ending", "referral"]);
    expect(kinds("Blue Door Homes")).toEqual(["stuck"]);
  });
  it("counts down the days left before homes are hidden", () => {
    expect(todos.find((t) => t.kind === "grace")!.detail).toContain("hidden in 4 days");
  });
  it("leaves suspended businesses alone", () => {
    const suspended = { ...data, businesses: data.businesses.map((b) => ({ ...b, suspended: true })) };
    expect(needsYou(suspended)).toEqual([]);
    expect(totals(suspended).paying).toBe(0);
    expect(totals(suspended).liveHomes).toBe(0);
  });
});

describe("money", () => {
  it("adds up what was collected, by India month", () => {
    const months = collectedByMonth(data.invoices, NOW);
    expect(months).toHaveLength(6);
    expect(months.at(-1)).toEqual({ month: "2026-06", paise: totals(data).collectedPaise });
    const late = { ...data.invoices[0], issuedAt: "2026-05-31T20:00:00Z" }; // 1 June in India
    expect(collectedByMonth([late], NOW).at(-1)!.paise).toBe(late.basePaise);
  });
  it("splits a financial year's GST so the parts add up", () => {
    const g = gstTotals(data.invoices, "2026-27");
    expect(g.basePaise + g.cgstPaise + g.sgstPaise + g.igstPaise).toBe(g.totalPaise);
  });
  it("lists renewals soonest first", () => {
    const due = renewals(data);
    expect(due.map((b) => b.name)).toEqual(["Hillside Rooms", "Lakeside Homestay", "Palm Court Villas"]);
  });
});

describe("lists", () => {
  it("narrows by tab and by words", () => {
    const needing = new Set(needsYou(data).map((t) => t.businessId));
    expect(filterBusinesses(data.businesses, "all", "  palm ", needing).map((b) => b.name)).toContain("Palm Court Villas");
    expect(filterBusinesses(data.businesses, "needs", "", needing)).toHaveLength(needing.size);
    expect(filterBusinesses(data.businesses, "direct", "", needing).every((b) => b.tier === "DIRECT")).toBe(true);
    expect(filterBusinesses(data.businesses, "pro", "", needing).every((b) => b.tier === "PRO")).toBe(true);
  });
  it("never shows more at a step than signed up", () => {
    const steps = funnel(data);
    expect(steps.every((s) => s.count <= steps[0].count)).toBe(true);
  });
});

describe("CSV", () => {
  it("quotes commas and stops formulas", () => {
    expect(csvCell("A, B")).toBe('"A, B"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+91")).toBe("'+91");
  });
  it("has a heading and one line per invoice", () => {
    expect(invoicesCsv(data.invoices).trim().split("\r\n")).toHaveLength(data.invoices.length + 1);
  });
});
