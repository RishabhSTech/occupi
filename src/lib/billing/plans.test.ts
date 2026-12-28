import { describe, expect, it } from "vitest";
import { FOUNDING_PRICE_PAISE, GST_RATE_PERCENT, PLANS, PRO_PRICE_PAISE } from "./plans";

describe("plan catalogue", () => {
  it("has the documented limits", () => {
    expect(PLANS.FREE.limits).toEqual({ properties: 1, aiEmailsPerMonth: 100, teamMembers: 2, ownerPortal: false, removeBadge: false });
    expect(PLANS.PRO.limits).toEqual({ properties: 10, aiEmailsPerMonth: 1500, teamMembers: 10, ownerPortal: true, removeBadge: true });
  });
  it("keeps prices in whole paise, founding below pro, and GST at 18", () => {
    for (const p of [PRO_PRICE_PAISE, FOUNDING_PRICE_PAISE]) expect(Number.isInteger(p)).toBe(true);
    expect(FOUNDING_PRICE_PAISE).toBeLessThan(PRO_PRICE_PAISE);
    expect(GST_RATE_PERCENT).toBe(18);
  });
});
