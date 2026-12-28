export type PlanId = "FREE" | "PRO";
export type Limits = { properties: number; aiEmailsPerMonth: number; teamMembers: number; ownerPortal: boolean; removeBadge: boolean };

/** PLACEHOLDER prices in paise, excluding GST. The owner has not set prices yet: change these two lines. */
export const PRO_PRICE_PAISE = 99_900;
export const FOUNDING_PRICE_PAISE = 79_900;
export const GST_RATE_PERCENT = 18;

/** PLACEHOLDER limits, one table. */
export const PLANS: Record<PlanId, { name: string; limits: Limits; pricePaise: number }> = {
  FREE: { name: "Free", pricePaise: 0, limits: { properties: 1, aiEmailsPerMonth: 100, teamMembers: 2, ownerPortal: false, removeBadge: false } },
  PRO: { name: "Pro", pricePaise: PRO_PRICE_PAISE, limits: { properties: 10, aiEmailsPerMonth: 1500, teamMembers: 10, ownerPortal: true, removeBadge: true } },
};
