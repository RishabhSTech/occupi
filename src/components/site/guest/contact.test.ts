import { describe, expect, it } from "vitest";
import { waLink } from "./contact";

describe("waLink", () => {
  it("adds India's code to a bare mobile number, with or without its leading 0", () => {
    expect(waLink("98765 43210")).toBe("https://wa.me/919876543210");
    expect(waLink("098765-43210")).toBe("https://wa.me/919876543210");
  });
  it("keeps a number that already has a country code", () => {
    expect(waLink("+91 98765-43210")).toBe("https://wa.me/919876543210");
    expect(waLink("919876543210")).toBe("https://wa.me/919876543210");
    expect(waLink("+65 9123 4567")).toBe("https://wa.me/6591234567");
  });
  it("is nothing without digits", () => {
    expect(waLink("")).toBeNull();
  });
});
