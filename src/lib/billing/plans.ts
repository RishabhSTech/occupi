/** The two plans a host can be on. */
export type Tier = "DIRECT" | "PRO";
/**
 * The stored `subscription.plan`: whether there is paid, free or granted time. "PRO" here means
 * "has time", on either plan. Which of the two plans it is lives in `subscription.tier`.
 */
export type PlanId = "FREE" | "PRO";
export type Limits = {
  properties: number;
  aiEmailsPerMonth: number;
  teamMembers: number;
  ownerPortal: boolean;
  removeBadge: boolean;
  /** Booking emails are read from the host's inbox by AI. Pro only. */
  bookingInbox: boolean;
  /** Suggested prices with their reasons. Pro only. */
  priceSuggestions: boolean;
};

/** Prices per live property per month, in paise, excluding GST. */
export const DIRECT_PRICE_PAISE = 49_900;
export const PRO_PRICE_PAISE = 149_900;
export const GST_RATE_PERCENT = 18;

export const TIERS: Record<Tier, { name: string; pricePaise: number }> = {
  DIRECT: { name: "Direct", pricePaise: DIRECT_PRICE_PAISE },
  PRO: { name: "Pro", pricePaise: PRO_PRICE_PAISE },
};

/** A business with no plan recorded is on Pro: everything from before the two plans. */
export const tierOf = (value: string | null | undefined): Tier => (value === "DIRECT" ? "DIRECT" : "PRO");

/** Drafts cost nothing, so their number is capped to stop abuse. */
export const MAX_SAVED_PROPERTIES = 50;

/** Booking emails read a month on Pro, before and after a property is paid for. */
export const UNPAID_EMAILS = 100;
export const PAID_EMAILS = 1500;

/** PLACEHOLDER limits, one place. `paidProperties` is how many may be live; null while nothing is paid. */
export function limitsFor(tier: Tier, paidProperties: number | null): Limits {
  const pro = tier === "PRO";
  const paid = paidProperties !== null;
  return {
    properties: paidProperties ?? 0,
    aiEmailsPerMonth: pro ? (paid ? PAID_EMAILS : UNPAID_EMAILS) : 0,
    teamMembers: paid ? 10 : 2,
    ownerPortal: paid,
    removeBadge: paid,
    bookingInbox: pro,
    priceSuggestions: pro,
  };
}

/** A price with 18% GST added, rounded to the paisa the same way the invoice does it. */
export const withGst = (paise: number) => paise + Math.round((paise * GST_RATE_PERCENT) / 100);

/** "₹499" or "₹588.82": paise appear only when there are some. */
export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0 })}`;
