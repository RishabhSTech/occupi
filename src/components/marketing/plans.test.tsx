import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Plans } from "./plans";

describe("Plans", () => {
  it("shows both plans with their price per live property and the total with GST", () => {
    const html = renderToStaticMarkup(<Plans />);
    for (const text of ["Direct", "Pro", "₹499", "₹1,499", "₹588.82", "₹1,768.82", "GST"]) expect(html).toContain(text);
    expect(html).toContain('href="/signin?plan=direct"');
    expect(html).toContain('href="/signin?plan=pro"');
  });
  it("offers no founding price", () => {
    expect(renderToStaticMarkup(<Plans />)).not.toMatch(/founding|places left|50% off/i);
  });
  it("makes no claim of a direct connection to the travel sites", () => {
    expect(renderToStaticMarkup(<Plans />)).not.toMatch(/channel (sync|manager)|connects? (directly )?to (Airbnb|Booking)/i);
  });
  it("makes no claims about customers, ratings or revenue growth", () => {
    expect(renderToStaticMarkup(<Plans />)).not.toMatch(/\d+\+? (hosts|properties) (trust|use)|\d\.\d out of 5|% (more|growth)/i);
  });
});
