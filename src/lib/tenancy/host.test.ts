import { describe, expect, it } from "vitest";
import { orgSlugFromHost } from "@/lib/tenancy/host";

const ROOT = "occupi.localhost:3000";

describe("orgSlugFromHost", () => {
  it("returns the subdomain label", () => {
    expect(orgSlugFromHost("lime.occupi.localhost:3000", ROOT)).toBe("lime");
  });

  it("matches the host case-insensitively", () => {
    expect(orgSlugFromHost("Lime.Occupi.LOCALHOST:3000", ROOT)).toBe("lime");
  });

  it.each([
    ["the bare root domain", "occupi.localhost:3000"],
    ["localhost", "localhost:3000"],
    ["an IP address", "127.0.0.1:3000"],
    ["a missing host", null],
    ["a foreign domain", "evil.com"],
    ["a foreign domain that ends with the root", "evilocc.occupi.localhost:3000.evil.com"],
    ["a nested subdomain", "a.b.occupi.localhost:3000"],
    ["a reserved label", "www.occupi.localhost:3000"],
    ["an empty label", ".occupi.localhost:3000"],
  ])("returns null for %s", (_name, host) => {
    expect(orgSlugFromHost(host, ROOT)).toBeNull();
  });

  it("returns null when the port differs from the root's", () => {
    expect(orgSlugFromHost("lime.occupi.localhost:4000", ROOT)).toBeNull();
  });
});
