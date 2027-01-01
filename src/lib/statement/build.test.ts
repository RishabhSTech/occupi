import { describe, expect, it } from "vitest";
import { buildStatement, rupees, shiftMonth, todayIn, type StatementEntry, type StatementHome } from "./build";

const home = (id: string, sharePercent: number | null = null): StatementHome => ({ id, name: `Home ${id}`, units: 1, sharePercent, sample: false });
const booking = { code: "OC-1", guest: "Asha", nights: 3, source: "AIRBNB" as const };
const entry = (over: Partial<StatementEntry>): StatementEntry => ({
  propertyId: "a", date: "2027-01-10", type: "REVENUE", amount: 9000, category: "Accommodation", description: "OC-1", unpaid: false, booking, ...over,
});
const entries = [
  entry({ type: "EXPENSE", date: "2027-01-12", amount: 500.5, category: "Cleaning", description: "Deep clean", booking: null, unpaid: true }),
  entry({ type: "OTA_FEE", amount: 1350, category: "Channel Commission" }),
  entry({}),
  entry({ type: "DEPOSIT_IN", amount: 2000, category: "Refundable Security Deposit", booking: null }),
  entry({ date: "2027-02-01", amount: 7000 }),
];
const input = {
  month: "2027-01",
  homes: [home("a", 60)],
  entries,
  stays: [{ propertyId: "a", checkIn: "2027-01-10", checkOut: "2027-01-13" }, { propertyId: "a", checkIn: "2026-12-30", checkOut: "2027-01-02" }],
  today: "2027-02-01",
  showGuests: true,
};

describe("buildStatement", () => {
  it("lists the month in date order with a running balance, leaving out deposits and other months", () => {
    const s = buildStatement(input);
    expect(s.lines.map((l) => [l.title, l.moneyIn, l.moneyOut, l.balance])).toEqual([
      ["Stay: Asha", 900000, 0, 900000],
      ["Channel commission", 0, 135000, 765000],
      ["Cleaning", 0, 50050, 714950],
    ]);
    expect(s.lines[2].detail).toBe("Deep clean · not paid yet");
    expect([s.moneyIn, s.moneyOut, s.net]).toEqual([900000, 185050, 714950]);
  });

  it("counts a stay on its check-in month but only the nights that fall inside the month", () => {
    const s = buildStatement(input);
    expect([s.stays, s.nights, s.occupancy]).toEqual([1, 4, 13]);
    expect(s.sources).toEqual([{ source: "Airbnb", stays: 1, amount: 900000 }]);
  });

  it("works out an owner's share and keeps guest names off their copy", () => {
    const s = buildStatement({ ...input, showGuests: false });
    expect(s.share).toBe(428970);
    expect(JSON.stringify(s)).not.toContain("Asha");
    expect(buildStatement({ ...input, homes: [home("a")] }).share).toBeNull();
  });

  it("says how much is still to come", () => {
    expect(buildStatement({ ...input, today: "2027-01-05" }).upcoming).toBe(900000);
  });

  it("formats money and months", () => {
    expect([rupees(714950), rupees(900000)]).toEqual(["₹7,149.50", "₹9,000"]);
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(todayIn("Asia/Kolkata", new Date("2027-01-31T20:00:00Z"))).toBe("2027-02-01");
  });
});
