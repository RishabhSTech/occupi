import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";

let currentSlug: string | null = null;
let currentBase = "";
let currentCookies: Record<string, string> = {};
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ ...(currentSlug ? { "x-org-slug": currentSlug } : {}), ...(currentBase ? { "x-site-base": currentBase } : {}) }),
  cookies: async () => ({ get: (name: string) => (currentCookies[name] ? { value: currentCookies[name] } : undefined) }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import { DEMO_QUIET_COOKIE } from "@/lib/onboarding/demo-cookie";
import SiteLayout from "./layout";
import SiteHome from "./page";
import PropertyPage from "./p/[slug]/page";

let a: TestOrg;
let b: TestOrg;

async function seed(org: TestOrg, slug: string, name: string, extra: Record<string, unknown> = {}) {
  const p = await adminDb.property.create({
    data: { organizationId: org.organizationId, slug, name, status: "ACTIVE", maxGuests: 4, basePrice: 3000, city: "Indore", state: "MP", ...extra },
  });
  await adminDb.propertyPhoto.create({ data: { organizationId: org.organizationId, propertyId: p.id, url: `https://img.example.com/${slug}.jpg`, alt: name, position: 0 } });
  return p;
}

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
  await adminDb.organization.update({ where: { id: a.organizationId }, data: { name: "Alpha Stays", whatsapp: "+91 98765-43210", brandColor: "#aa3311", plan: "FREE" } });
  await adminDb.organization.update({ where: { id: b.organizationId }, data: { name: "Beta Stays", plan: "PRO" } });
  await seed(a, "alpha-villa", "Alpha Villa", { description: "Lovely.", amenities: ["Wifi", "Pool"], houseRules: "No parties", addressLine: "SECRET ROAD 12" });
  await seed(b, "beta-villa", "Beta Villa");
  await seed(a, "alpha-draft", "Alpha Draft", { status: "DRAFT" });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

const html = async (el: Promise<React.ReactElement>) => renderToStaticMarkup(await el);

describe("public site rendering", () => {
  it("keeps its own links under /s/<slug> when served at a path", async () => {
    currentSlug = a.slug;
    currentBase = `/s/${a.slug}`;
    try {
      expect(await html(SiteHome())).toContain(`href="/s/${a.slug}/p/alpha-villa"`);
    } finally {
      currentBase = "";
    }
  });
  it("shows only the visiting organization's live properties", async () => {
    currentSlug = a.slug;
    const home = await html(SiteHome());
    expect(home).toContain("Alpha Villa");
    expect(home).not.toContain("Beta Villa");
    expect(home).not.toContain("Alpha Draft");
  });
  it("shows a property page with the host template and never the street address", async () => {
    currentSlug = a.slug;
    const page = await html(PropertyPage({ params: Promise.resolve({ slug: "alpha-villa" }) }));
    expect(page).toContain("Alpha Villa");
    expect(page).toContain("What this place offers");
    expect(page).toContain("No parties");
    expect(page).toContain("Select your dates");
    expect(page).not.toContain("SECRET ROAD");
  });
  it("answers 404 for another organization's, draft and unknown properties and for unknown hosts", async () => {
    currentSlug = a.slug;
    for (const slug of ["beta-villa", "alpha-draft", "nope"]) {
      await expect(PropertyPage({ params: Promise.resolve({ slug }) })).rejects.toThrow("NEXT_NOT_FOUND");
    }
    currentSlug = "does-not-exist";
    await expect(SiteHome()).rejects.toThrow("NEXT_NOT_FOUND");
    currentSlug = null;
    await expect(SiteHome()).rejects.toThrow("NEXT_NOT_FOUND");
  });
  it("shows the Powered by Occupi badge on unpaid sites only, and a digits-only WhatsApp link", async () => {
    currentSlug = a.slug;
    const paid = await html(SiteLayout({ children: null }));
    expect(paid).not.toContain("Powered by Occupi");
    expect(paid).toContain('href="https://wa.me/919876543210"');
    expect(paid).toContain("--site-accent:#aa3311");
    currentSlug = (await makeOrg(["OWNER"], { plan: "FREE" })).slug;
    expect(await html(SiteLayout({ children: null }))).toContain("Powered by Occupi");
  });
  it("shows sample homes to the signed-in owner only", async () => {
    await seed(a, "practice-home", "Practice Home", { isSample: true });
    currentSlug = a.slug;
    const signedIn = async (org: TestOrg, role: "OWNER" | "STAFF") => ({ [SESSION_COOKIE]: await createSession({ userId: org.actor(role).userId }) });
    const practice = () => PropertyPage({ params: Promise.resolve({ slug: "practice-home" }) });

    for (const cookies of [{}, await signedIn(a, "STAFF"), await signedIn(b, "OWNER")] as Record<string, string>[]) {
      currentCookies = cookies;
      expect(await html(SiteHome())).not.toContain("Practice Home");
      await expect(practice()).rejects.toThrow("NEXT_NOT_FOUND");
    }

    currentCookies = await signedIn(a, "OWNER");
    expect(await html(SiteHome())).toContain("Practice Home");
    expect(await html(SiteLayout({ children: null }))).toContain("guests do not see the sample homes");
    expect(await html(practice())).toContain("Practice Home");
    currentCookies = { ...currentCookies, [DEMO_QUIET_COOKIE]: "1" };
    expect(await html(SiteLayout({ children: null }))).not.toContain("guests do not see");
    currentCookies = {};
  });
  it("answers chosen dates with the price for the stay, and ignores dates that have passed", async () => {
    currentSlug = a.slug;
    // A home is only free if it has a unit to book, as every home made in the app does.
    const villa = await adminDb.property.findFirstOrThrow({ where: { organizationId: a.organizationId, slug: "alpha-villa" } });
    await adminDb.unit.create({ data: { organizationId: a.organizationId, propertyId: villa.id, name: "Entire home", maxGuests: 4, bedrooms: 1, bathrooms: 1, beds: 1 } });
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
    const search = (checkIn: string, checkOut: string, guests = "2") => SiteHome({ searchParams: Promise.resolve({ checkIn, checkOut, guests }) });
    const priced = await html(search(day(30), day(33)));
    expect(priced).toContain("total for 3 nights");
    expect(priced).toContain("₹9,000"); // three nights, no GST without the add-on
    expect(priced).toContain(`/p/alpha-villa?checkIn=${day(30)}&amp;checkOut=${day(33)}&amp;guests=2`);
    expect(await html(search(day(30), day(33), "9"))).toContain("Sleeps up to 4");
    expect(await html(search("2020-01-01", "2020-01-04"))).not.toContain("total for");
  });
  it("offers no link to homes, and no way to message, on a site that has neither", async () => {
    currentSlug = (await makeOrg(["OWNER"])).slug;
    const layout = await html(SiteLayout({ children: null }));
    expect(layout).not.toContain("#homes");
    const home = await html(SiteHome());
    expect(home).toContain("Please check back soon.");
    expect(home).not.toContain("Message the host");
  });
});
