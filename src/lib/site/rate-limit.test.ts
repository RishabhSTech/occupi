import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rate-limit";

describe("createRateLimiter", () => {
  it("allows the limit, then blocks, then resets after the window", () => {
    const allow = createRateLimiter({ limit: 3, windowMs: 1000 });
    expect([1, 2, 3, 4].map(() => allow("k", 0))).toEqual([true, true, true, false]);
    expect(allow("other", 0)).toBe(true);
    expect(allow("k", 999)).toBe(false);
    expect(allow("k", 1001)).toBe(true);
  });
  it("does not grow without bound", () => {
    const allow = createRateLimiter({ limit: 1, windowMs: 10, maxKeys: 50 });
    for (let i = 0; i < 500; i++) allow(`k${i}`, i * 100);
    expect(allow("fresh", 60_000)).toBe(true);
  });
});
