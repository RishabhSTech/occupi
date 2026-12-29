export type PlanId = "FREE" | "PRO";
export type Limits = { properties: number; aiEmailsPerMonth: number; teamMembers: number; ownerPortal: boolean; removeBadge: boolean };

/** Prices per live property per month, in paise, excluding GST. */
export const PRO_PRICE_PAISE = 99_900;
/** 50% off for founding hosts, rounded down to a whole rupee. */
export const FOUNDING_PRICE_PAISE = 49_900;
export const GST_RATE_PERCENT = 18;

/** Drafts cost nothing, so their number is capped to stop abuse. */
export const MAX_SAVED_PROPERTIES = 50;

/** PLACEHOLDER limits, one table. `properties` is how many may be live: the number paid for. */
export const PLANS: Record<PlanId, { name: string; limits: Limits; pricePaise: number }> = {
  FREE: { name: "Free", pricePaise: 0, limits: { properties: 0, aiEmailsPerMonth: 100, teamMembers: 2, ownerPortal: false, removeBadge: false } },
  PRO: { name: "Pro", pricePaise: PRO_PRICE_PAISE, limits: { properties: MAX_SAVED_PROPERTIES, aiEmailsPerMonth: 1500, teamMembers: 10, ownerPortal: true, removeBadge: true } },
};

/** A price with 18% GST added, rounded to the paisa the same way the invoice does it. */
export const withGst = (paise: number) => paise + Math.round((paise * GST_RATE_PERCENT) / 100);

/** "₹999" or "₹1,178.82": paise appear only when there are some. */
export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0 })}`;
