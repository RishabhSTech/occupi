import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BillingView } from "./billing-view";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

const base = {
  plan: "FREE" as const, tier: "PRO" as const, periodEnd: null, lockedProperties: 0,
  limits: { properties: 1, aiEmailsPerMonth: 100, teamMembers: 2, ownerPortal: false, removeBadge: false, bookingInbox: true, priceSuggestions: true },
  usage: { properties: 1, teamMembers: 1, emailsThisMonth: 4 }, invoices: [],
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const view = (over: Record<string, unknown>, canUpgrade: boolean) => renderToStaticMarkup(<BillingView s={{ ...base, ...over } as any} canUpgrade={canUpgrade} />);

describe("BillingView", () => {
  it("has exactly one h1", () => {
    expect(view({}, true).match(/<h1/g)).toHaveLength(1);
  });
  it("offers payment only to roles that can ask for it, unpaid or wanting more", () => {
    expect(view({}, true)).toContain("Put your home live");
    expect(view({}, false)).not.toContain("Ask to pay");
    expect(view({ plan: "PRO" }, true)).toContain("Add more homes");
  });
  it("shows a Hidden badge when live properties are not paid for", () => {
    expect(view({ lockedProperties: 2 }, true)).toContain("Hidden");
    expect(view({ lockedProperties: 0 }, true)).not.toContain("Hidden");
  });
  it("says the first month is free before, during and after it", () => {
    const endsAt = new Date("2027-02-01T06:00:00Z");
    const hiddenFrom = new Date("2027-02-08T06:00:00Z");
    expect(view({ freeMonth: { state: "available" } }, true)).toContain("Your first month is free");
    const running = view({ plan: "PRO", freeMonth: { state: "running", endsAt, hiddenFrom } }, true);
    expect(running).toContain("Free until 1 Feb 2027");
    expect(running).not.toContain(">Paid<");
    expect(view({ plan: "PRO", freeMonth: { state: "ended", endsAt, hiddenFrom } }, true)).toContain("until 8 Feb 2027");
    expect(view({ lockedProperties: 1, freeMonth: { state: "ended", endsAt, hiddenFrom } }, true)).toContain("hidden from your public site until you pay");
  });
  it("names the plan and lets an unpaid owner switch, while a paid one asks", () => {
    expect(view({}, true)).toContain("Switch to Direct");
    expect(view({ plan: "PRO" }, true)).toContain("Ask to move to Direct");
    expect(view({}, false)).not.toContain("Switch to Direct");
    const direct = view({ tier: "DIRECT", limits: { ...base.limits, bookingInbox: false, priceSuggestions: false } }, true);
    expect(direct).toContain("Switch to Pro");
    expect(direct).toContain("Each live home on Direct is ₹499");
    expect(direct).not.toContain("Booking emails read this month");
  });
});
