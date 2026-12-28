import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminShell } from "./admin-shell";

const render = (role: "OWNER" | "STAFF", pathname: string) =>
  renderToStaticMarkup(<AdminShell orgName="Lime Kraft" role={role} pathname={pathname}><p>content</p></AdminShell>);

describe("AdminShell", () => {
  it("marks only the current page with aria-current and shows the organization", () => {
    const html = render("OWNER", "/admin/calendar");
    expect(html.match(/aria-current="page"/g)?.length).toBe(2); // sidebar + tab bar
    expect(html).toContain("Lime Kraft");
    expect(html).toContain("content");
  });
  it("treats nested paths as the parent item, and /admin only as Today", () => {
    const current = (html: string) => [...html.matchAll(/<a[^>]*aria-current="page"[^>]*>(.*?)<\/a>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
    expect(new Set(current(render("OWNER", "/admin/properties/abc/listing")))).toEqual(new Set(["Properties"]));
    expect(new Set(current(render("OWNER", "/admin")))).toEqual(new Set(["Today"]));
  });
  it("labels both navigations and hides billing from staff", () => {
    const html = render("STAFF", "/admin");
    expect(html).toContain('aria-label="Main"');
    expect(html).toContain('aria-label="Quick"');
    expect(html).not.toContain("Billing");
  });
});
