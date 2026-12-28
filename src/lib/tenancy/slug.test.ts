import { describe, expect, it } from "vitest";
import { isReservedSlug, normaliseSlug, validateSlug } from "@/lib/tenancy/slug";

describe("normaliseSlug", () => {
  it("lowercases, trims and turns spaces into hyphens", () => {
    expect(normaliseSlug("  Lime Kraft Stays ")).toBe("lime-kraft-stays");
  });

  it("folds accents, strips symbols, collapses and trims hyphens", () => {
    expect(normaliseSlug("--Café__Ghar--")).toBe("cafe-ghar");
    expect(normaliseSlug("a   b")).toBe("a-b");
  });

  it("returns an empty string when nothing usable is left", () => {
    expect(normaliseSlug("!!!")).toBe("");
    expect(normaliseSlug("घर")).toBe("");
  });

  it("caps the length at 40 without a trailing hyphen", () => {
    const slug = normaliseSlug("a".repeat(39) + " b");
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("isReservedSlug", () => {
  it.each(["www", "app", "api", "admin", "auth", "static", "assets", "mail", "support", "help", "status", "blog", "docs", "occupi"])(
    "reserves %s",
    (slug) => expect(isReservedSlug(slug)).toBe(true),
  );
  it("does not reserve ordinary names", () => expect(isReservedSlug("lime-kraft")).toBe(false));
});

describe("validateSlug", () => {
  it("accepts and normalises a good slug", () => {
    expect(validateSlug("Lime Kraft")).toEqual({ ok: true, slug: "lime-kraft" });
  });
  it("rejects reserved words in any case", () => {
    expect(validateSlug("WWW")).toEqual({ ok: false, reason: "RESERVED" });
    expect(validateSlug("admin")).toEqual({ ok: false, reason: "RESERVED" });
  });
  it("rejects slugs shorter than 3 characters", () => {
    expect(validateSlug("ab")).toEqual({ ok: false, reason: "TOO_SHORT" });
  });
  it("rejects input with nothing usable", () => {
    expect(validateSlug("!!!")).toEqual({ ok: false, reason: "EMPTY" });
    expect(validateSlug("   ")).toEqual({ ok: false, reason: "EMPTY" });
  });
});
