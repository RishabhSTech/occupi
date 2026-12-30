import { describe, expect, it } from "vitest";
import { canonicalRedirect } from "./canonical";

describe("canonicalRedirect", () => {
  it("sends pages on the production vercel.app address to the root domain", () => {
    expect(canonicalRedirect("occupi-tau.vercel.app", "/signin", "occupi.example.com", "production")).toBe("https://occupi.example.com/signin");
  });
  it("leaves previews, the real domain, API and calendar paths alone", () => {
    expect(canonicalRedirect("occupi-git-x.vercel.app", "/", "occupi.example.com", "preview")).toBeNull();
    expect(canonicalRedirect("occupi.example.com", "/", "occupi.example.com", "production")).toBeNull();
    expect(canonicalRedirect("occupi-tau.vercel.app", "/api/cron/tick", "occupi.example.com", "production")).toBeNull();
    expect(canonicalRedirect("occupi-tau.vercel.app", "/ical/t.ics", "occupi.example.com", "production")).toBeNull();
  });
});
