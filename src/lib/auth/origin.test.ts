import { describe, expect, it } from "vitest";
import { isCrossOrigin } from "./origin";

describe("isCrossOrigin", () => {
  it("allows same-host writes, reads and requests without an Origin", () => {
    expect(isCrossOrigin("POST", "https://a.example.com", "a.example.com")).toBe(false);
    expect(isCrossOrigin("GET", "https://evil.test", "a.example.com")).toBe(false);
    expect(isCrossOrigin("POST", null, "a.example.com")).toBe(false);
  });
  it("blocks writes from a sibling, a foreign site or an opaque origin", () => {
    expect(isCrossOrigin("POST", "https://b.example.com", "a.example.com")).toBe(true);
    expect(isCrossOrigin("DELETE", "https://evil.test", "a.example.com")).toBe(true);
    expect(isCrossOrigin("PATCH", "null", "a.example.com")).toBe(true);
  });
});
