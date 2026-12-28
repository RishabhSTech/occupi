import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PLANS, PRO_PRICE_PAISE } from "@/lib/billing/plans";
import { Plans } from "./plans";

describe("Plans", () => {
  it("shows limits and the Pro price from the plan config, excluding GST", () => {
    const html = renderToStaticMarkup(<Plans seatsLeft={97} />);
    expect(html).toContain(`${PLANS.FREE.limits.properties} property`);
    expect(html).toContain(`${PLANS.PRO.limits.properties} properties`);
    expect(html).toContain((PRO_PRICE_PAISE / 100).toLocaleString("en-IN"));
    expect(html).toContain("excl. GST");
    expect(html).toContain("97");
  });
  it("falls back to wording without a number when seats are unknown", () => {
    expect(renderToStaticMarkup(<Plans seatsLeft={null} />)).toContain("Limited places");
  });
  it("makes no claims about customers, ratings or revenue growth", () => {
    const html = renderToStaticMarkup(<Plans seatsLeft={null} />);
    expect(html).not.toMatch(/\d+\+? (hosts|properties) (trust|use)|\d\.\d out of 5|% (more|growth)/i);
  });
});
