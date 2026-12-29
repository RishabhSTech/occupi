import { describe, expect, it } from "vitest";
import { FOUNDING_PRICE_PAISE, GST_RATE_PERCENT, PLANS, PRO_PRICE_PAISE, rupees, withGst } from "./plans";

describe("plan catalogue", () => {
  it("has the documented limits", () => {
    expect(PLANS.FREE.limits).toEqual({ properties: 0, aiEmailsPerMonth: 100, teamMembers: 2, ownerPortal: false, removeBadge: false });
    expect(PLANS.PRO.limits).toEqual({ properties: 50, aiEmailsPerMonth: 1500, teamMembers: 10, ownerPortal: true, removeBadge: true });
  });
  it("keeps prices in whole paise, founding below pro, and GST at 18", () => {
    for (const p of [PRO_PRICE_PAISE, FOUNDING_PRICE_PAISE]) expect(Number.isInteger(p)).toBe(true);
    expect(PRO_PRICE_PAISE).toBe(99_900);
    expect(FOUNDING_PRICE_PAISE).toBe(49_900); // 50% off, rounded down to a whole rupee
    expect(GST_RATE_PERCENT).toBe(18);
  });
});

describe("totals with GST", () => {
  it("adds 18% to the regular and founding price for one or several properties", () => {
    expect(withGst(PRO_PRICE_PAISE)).toBe(117_882);
    expect(withGst(FOUNDING_PRICE_PAISE)).toBe(58_882);
    expect(withGst(3 * FOUNDING_PRICE_PAISE)).toBe(176_646);
    expect(rupees(withGst(PRO_PRICE_PAISE))).toBe("₹1,178.82");
    expect(rupees(PRO_PRICE_PAISE)).toBe("₹999");
  });
});
