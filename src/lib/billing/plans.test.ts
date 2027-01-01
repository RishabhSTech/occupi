import { describe, expect, it } from "vitest";
import { DIRECT_PRICE_PAISE, GST_RATE_PERCENT, limitsFor, PRO_PRICE_PAISE, rupees, tierOf, withGst } from "./plans";

describe("plan catalogue", () => {
  it("has the documented limits for Pro, before and after paying", () => {
    expect(limitsFor("PRO", null)).toEqual({ properties: 0, aiEmailsPerMonth: 100, teamMembers: 2, ownerPortal: false, removeBadge: false, bookingInbox: true, priceSuggestions: true });
    expect(limitsFor("PRO", 3)).toEqual({ properties: 3, aiEmailsPerMonth: 1500, teamMembers: 10, ownerPortal: true, removeBadge: true, bookingInbox: true, priceSuggestions: true });
  });
  it("gives Direct everything else, without the inbox, AI reading or suggested prices", () => {
    expect(limitsFor("DIRECT", 3)).toEqual({ ...limitsFor("PRO", 3), aiEmailsPerMonth: 0, bookingInbox: false, priceSuggestions: false });
    expect(limitsFor("DIRECT", null)).toEqual({ ...limitsFor("PRO", null), aiEmailsPerMonth: 0, bookingInbox: false, priceSuggestions: false });
  });
  it("treats a business with no plan recorded as Pro", () => {
    expect([tierOf(undefined), tierOf(null), tierOf("PRO"), tierOf("DIRECT")]).toEqual(["PRO", "PRO", "PRO", "DIRECT"]);
  });
  it("keeps prices in whole paise and GST at 18", () => {
    expect(DIRECT_PRICE_PAISE).toBe(49_900);
    expect(PRO_PRICE_PAISE).toBe(149_900);
    expect(GST_RATE_PERCENT).toBe(18);
  });
});

describe("totals with GST", () => {
  it("adds 18% to either price for one or several properties", () => {
    expect(withGst(DIRECT_PRICE_PAISE)).toBe(58_882);
    expect(withGst(PRO_PRICE_PAISE)).toBe(176_882);
    expect(withGst(3 * DIRECT_PRICE_PAISE)).toBe(176_646);
    expect(rupees(withGst(PRO_PRICE_PAISE))).toBe("₹1,768.82");
    expect(rupees(PRO_PRICE_PAISE)).toBe("₹1,499");
  });
});
