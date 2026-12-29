import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Plans } from "./plans";

describe("Plans", () => {
  it("shows the founding price per live property, the regular price and the total with GST", () => {
    const html = renderToStaticMarkup(<Plans seatsLeft={97} />);
    expect(html).toContain("Each live property, a month");
    expect(html).toContain("₹499");
    expect(html).toContain("₹999");
    expect(html).toContain("₹588.82");
    expect(html).toContain("GST");
    expect(html).toContain("97 of 100");
  });
  it("shows the regular price once the founding places are gone", () => {
    const html = renderToStaticMarkup(<Plans seatsLeft={0} />);
    expect(html).toContain("₹1,178.82");
    expect(html).not.toContain("<s ");
  });
  it("falls back to wording without a number when seats are unknown", () => {
    expect(renderToStaticMarkup(<Plans seatsLeft={null} />)).toContain("Limited places");
  });
  it("makes no claims about customers, ratings or revenue growth", () => {
    const html = renderToStaticMarkup(<Plans seatsLeft={null} />);
    expect(html).not.toMatch(/\d+\+? (hosts|properties) (trust|use)|\d\.\d out of 5|% (more|growth)/i);
  });
});
