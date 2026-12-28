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
  it("shows the upgrade card only to roles that can change the plan, and only on Free", () => {
    expect(view({}, true)).toContain("Upgrade to Pro");
    expect(view({}, false)).not.toContain("Upgrade to Pro");
    expect(view({ plan: "PRO" }, true)).not.toContain("Upgrade to Pro");
  });
  it("shows a Locked badge when properties are over the plan", () => {
    expect(view({ lockedProperties: 2 }, true)).toContain("Locked");
    expect(view({ lockedProperties: 0 }, true)).not.toContain("Locked");
  });
});
