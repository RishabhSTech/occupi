import { describe, expect, it } from "vitest";
import { buildOrgHeaders } from "@/lib/tenancy/request-headers";

const ROOT = "occupi.localhost:3000";

describe("buildOrgHeaders", () => {
  it("sets x-org-slug from the host", () => {
    const headers = buildOrgHeaders("lime.occupi.localhost:3000", ROOT, new Headers({ accept: "text/html" }));
    expect(headers.get("x-org-slug")).toBe("lime");
    expect(headers.get("accept")).toBe("text/html");
  });

  it("overwrites a forged x-org-slug with the host-derived value", () => {
    const headers = buildOrgHeaders("lime.occupi.localhost:3000", ROOT, new Headers({ "x-org-slug": "victim" }));
    expect(headers.get("x-org-slug")).toBe("lime");
  });

  it("removes a forged x-org-slug when the host has no organization", () => {
    for (const host of ["occupi.localhost:3000", "localhost:3000", "127.0.0.1:3000", "evil.com", null]) {
      const headers = buildOrgHeaders(host, ROOT, new Headers({ "x-org-slug": "victim" }));
      expect(headers.has("x-org-slug"), String(host)).toBe(false);
    }
  });

  it("does not mutate the incoming headers", () => {
    const incoming = new Headers({ "x-org-slug": "victim" });
    buildOrgHeaders("lime.occupi.localhost:3000", ROOT, incoming);
    expect(incoming.get("x-org-slug")).toBe("victim");
  });
});
