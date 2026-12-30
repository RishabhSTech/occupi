import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { proxy } from "@/proxy";
import { rewriteForSite } from "./routing";

describe("rewriteForSite", () => {
  it("maps the public paths of an organization host to the internal site routes", () => {
    expect(rewriteForSite("/", "a")).toBe("/site");
    expect(rewriteForSite("/p/lake-house", "a")).toBe("/site/p/lake-house");
  });
  it("leaves app, api, auth and asset paths alone", () => {
    for (const p of ["/admin", "/admin/calendar", "/api/public/quote", "/ical/t.ics", "/_next/static/x.js", "/signin", "/start", "/favicon.ico", "/robots.txt"]) {
      expect(rewriteForSite(p, "a")).toBeNull();
    }
  });
  it("does nothing without an organization", () => {
    expect(rewriteForSite("/", null)).toBeNull();
    expect(rewriteForSite("/p/x", null)).toBeNull();
  });
  it("hides Occupi's marketing pages on an organization host only", () => {
    for (const p of ["/pricing", "/features/calendar", "/help", "/about", "/contact", "/privacy"]) {
      expect(rewriteForSite(p, "a")).toBe("/__not-found");
      expect(rewriteForSite(p, null)).toBeNull();
    }
  });
  it("blocks the internal /site paths on every host", () => {
    for (const slug of ["a", null]) {
      expect(rewriteForSite("/site", slug)).toBe("/__not-found");
      expect(rewriteForSite("/site/p/x", slug)).toBe("/__not-found");
    }
  });
  it("rejects a malformed property segment", () => {
    expect(rewriteForSite("/p/", "a")).toBeNull();
    expect(rewriteForSite("/p/a/b", "a")).toBeNull();
  });
});

describe("proxy on organization hosts", () => {
  const saved = process.env.APP_ROOT_DOMAIN;
  beforeEach(() => {
    process.env.APP_ROOT_DOMAIN = "occupi.localhost:3000";
  });
  afterEach(() => {
    process.env.APP_ROOT_DOMAIN = saved;
  });
  const call = (host: string, path: string, headers: Record<string, string> = {}) =>
    proxy(new NextRequest(`http://localhost:3000${path}`, { headers: { host, ...headers } }));

  it("rewrites the home page of a valid organization host", () => {
    const res = call("lake.occupi.localhost:3000", "/");
    expect(res.headers.get("x-middleware-rewrite")).toContain("/site");
  });
  it("does not rewrite the root domain, and passes admin through", () => {
    expect(call("occupi.localhost:3000", "/").headers.get("x-middleware-rewrite")).toBeNull();
    expect(call("lake.occupi.localhost:3000", "/api/public/quote").headers.get("x-middleware-rewrite")).toBeNull();
  });
  it("ignores a forged org header and does not treat look-alike hosts as organizations", () => {
    const forged = call("occupi.localhost:3000", "/", { "x-org-slug": "victim" });
    expect(forged.headers.get("x-middleware-rewrite")).toBeNull();
    for (const host of ["a.occupi.localhost:3000.evil.test", "b.a.occupi.localhost:3000", "evil.test"]) {
      expect(call(host, "/").headers.get("x-middleware-rewrite")).toBeNull();
    }
  });
  it("serves a business's site under /s/<slug> on the root domain", () => {
    for (const [path, internal] of [["/s/lake", "/site"], ["/s/lake/p/villa", "/site/p/villa"], ["/s/lake/api/public/quote?property=villa", "/api/public/quote?property=villa"]]) {
      const res = call("occupi.localhost:3000", path, { "x-org-slug": "victim" });
      expect(res.headers.get("x-middleware-rewrite")).toBe(`http://localhost:3000${internal}`);
      expect(res.headers.get("x-middleware-request-x-org-slug")).toBe("lake");
      expect(res.headers.get("x-middleware-request-x-site-base")).toBe("/s/lake");
    }
  });
  it("shows nothing else under /s/<slug>, and no site for a reserved or malformed slug", () => {
    for (const path of ["/s/lake/pricing", "/s/lake/signin", "/s/lake/api/properties", "/s/lake/site"]) {
      expect(call("occupi.localhost:3000", path).headers.get("x-middleware-rewrite")).toContain("/__not-found");
    }
    for (const path of ["/s/www", "/s/Not_A_Slug"]) {
      expect(call("occupi.localhost:3000", path).headers.get("x-middleware-rewrite")).toBeNull();
    }
  });
  it("picks the dashboard's business from the cookie on the root domain", () => {
    const chosen = (path: string, headers: Record<string, string>) => call("occupi.localhost:3000", path, headers).headers.get("x-middleware-request-x-org-slug");
    expect(chosen("/api/properties", { cookie: "occupi_org=lake" })).toBe("lake");
    expect(chosen("/admin", { cookie: "occupi_org=lake; occupi_session=t" })).toBe("lake");
    expect(chosen("/api/public/quote", { cookie: "occupi_org=lake" })).toBeNull();
    expect(chosen("/api/properties", { cookie: "occupi_org=Not_A_Slug", "x-org-slug": "victim" })).toBeNull();
  });
  it("remembers the business when /s/<slug>/admin is opened", () => {
    const res = call("occupi.localhost:3000", "/s/lake/admin/calendar", { cookie: "occupi_session=t" });
    expect(res.headers.get("location")).toBe("http://localhost:3000/admin/calendar");
    expect(res.headers.get("set-cookie")).toContain("occupi_org=lake");
    expect(call("occupi.localhost:3000", "/s/lake/admin").headers.get("location")).toBe("http://localhost:3000/signin");
  });
  it("refuses a write sent from another host", () => {
    const res = proxy(new NextRequest("http://localhost:3000/api/reservations", { method: "POST", headers: { host: "lake.occupi.localhost:3000", origin: "https://evil.test" } }));
    expect(res.status).toBe(403);
  });
  it("blocks direct visits to the internal paths", () => {
    expect(call("lake.occupi.localhost:3000", "/site/p/x").headers.get("x-middleware-rewrite")).toContain("/__not-found");
  });
});
