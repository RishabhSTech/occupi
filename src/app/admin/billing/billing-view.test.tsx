import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BillingView } from "./billing-view";

const base = {
  plan: "FREE" as const, founding: false, periodEnd: null, lockedProperties: 0,
  limits: { properties: 1, aiEmailsPerMonth: 100, teamMembers: 2, ownerPortal: false, removeBadge: false },
  usage: { properties: 1, teamMembers: 1, emailsThisMonth: 4 }, invoices: [],
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const view = (over: Record<string, unknown>, canUpgrade: boolean) => renderToStaticMarkup(<BillingView s={{ ...base, ...over } as any} canUpgrade={canUpgrade} />);

describe("BillingView", () => {
  it("has exactly one h1", () => {
    expect(view({}, true).match(/<h1/g)).toHaveLength(1);
  });
  it("offers payment only to roles that can ask for it, unpaid or wanting more", () => {
    expect(view({}, true)).toContain("Put your property live");
    expect(view({}, false)).not.toContain("Ask to pay");
    expect(view({ plan: "PRO" }, true)).toContain("Add more properties");
  });
  it("shows a Hidden badge when live properties are not paid for", () => {
    expect(view({ lockedProperties: 2 }, true)).toContain("Hidden");
    expect(view({ lockedProperties: 0 }, true)).not.toContain("Hidden");
  });
});
