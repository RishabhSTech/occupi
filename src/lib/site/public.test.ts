import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { getPublicProperty, listPublicProperties, resolvePublicOrg } from "./public";

let a: TestOrg;
let b: TestOrg;
const base = { city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 7000, cleaningFee: 500 };
async function prop(org: TestOrg, slug: string, extra: Record<string, unknown> = {}) {
  return adminDb.property.create({ data: { organizationId: org.organizationId, slug, name: `Home ${slug}`, status: "ACTIVE", ...base, ...extra } });
}

beforeAll(async () => {
  a = await makeOrg(["OWNER"]);
  b = await makeOrg(["OWNER"]);
  await prop(a, "a-live", { tagline: "Calm", amenities: ["Wifi", "Kitchen"], houseRules: "No smoking", cancellationPolicy: "Flexible" });
  await prop(a, "a-draft", { status: "DRAFT" });
  await prop(a, "a-archived", { status: "ARCHIVED" });
  await prop(a, "a-sample", { isSample: true });
  await prop(b, "b-live");
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("resolvePublicOrg", () => {
  it("finds an active organization by slug, with branding and the badge flag", async () => {
    const found = await resolvePublicOrg(a.slug);
    expect(found?.organizationId).toBe(a.organizationId);
    expect(found?.branding).toMatchObject({ brandColor: "#1f6f5c", showBadge: false });
    expect(Object.keys(found!.branding).sort()).toEqual(["brandColor", "contactEmail", "contactPhone", "name", "showBadge", "tagline", "whatsapp"]);
  });
  it("shows the badge until the business has paid", async () => {
    expect((await resolvePublicOrg((await makeOrg(["OWNER"], { plan: "FREE" })).slug))?.branding.showBadge).toBe(true);
  });
  it("hides the badge on a paid plan", async () => {
    await adminDb.organization.update({ where: { id: b.organizationId }, data: { plan: "PRO" } });
    expect((await resolvePublicOrg(b.slug))?.branding.showBadge).toBe(false);
  });
  it("returns null for unknown, reserved, malformed and suspended slugs", async () => {
    for (const slug of ["nope-nothing-here", "admin", "", "A B", "x".repeat(60)]) expect(await resolvePublicOrg(slug)).toBeNull();
    const c = await makeOrg(["OWNER"]);
    await adminDb.organization.update({ where: { id: c.organizationId }, data: { status: "SUSPENDED" } });
    expect(await resolvePublicOrg(c.slug)).toBeNull();
  });
  it("normalises case and whitespace", async () => {
    expect((await resolvePublicOrg(`  ${a.slug.toUpperCase()} `))?.organizationId).toBe(a.organizationId);
  });
  it("leaves the app role unable to read organizations without the lookup setting", async () => {
    expect(await db.organization.count()).toBe(0);
  });
});

describe("public properties", () => {
  it("shows published reviews only, under the guest's first name", async () => {
    const home = await prop(a, "a-reviewed", { highlights: [{ code: "SELF_CHECK_IN", subtitle: null }], thingsToKnow: [{ group: "HOUSE_RULES", code: "CHECK_IN_AFTER", label: "Check-in after {checkInFrom}" }] });
    const guest = await adminDb.guest.create({ data: { organizationId: a.organizationId, name: "Priya Sharma" } });
    await adminDb.review.create({ data: { organizationId: a.organizationId, propertyId: home.id, guestId: guest.id, rating: 5, body: "Very clean", status: "PUBLISHED" } });
    await adminDb.review.create({ data: { organizationId: a.organizationId, propertyId: home.id, rating: 1, body: "Not shown", authorName: "Hidden Person", status: "HIDDEN" } });
    const full = await getPublicProperty(a.organizationId, "a-reviewed");
    expect(full?.reviews.map((r) => [r.name, r.body])).toEqual([["Priya", "Very clean"]]);
    expect(full?.reviewSummary.count).toBe(1);
    expect(full?.highlights.map((h) => h.title)).toEqual(["Self check-in"]);
    expect(full?.thingsToKnow[0].label).toBe("Check-in after 2:00 pm");
    await adminDb.property.delete({ where: { id: home.id } });
  });
  it("lists only the organization's active, non-sample properties with exactly the whitelisted fields", async () => {
    const list = await listPublicProperties(a.organizationId);
    expect(list.map((p) => p.slug)).toEqual(["a-live"]);
    expect(Object.keys(list[0]).sort()).toEqual(["bedrooms", "bathrooms", "city", "fromPrice", "maxGuests", "name", "photos", "slug", "state", "tagline"].sort());
    expect(list[0]).toMatchObject({ fromPrice: 7000, photos: [] });
  });
  it("returns the full public property, never another organization's or a hidden one", async () => {
    const full = await getPublicProperty(a.organizationId, "a-live");
    expect(Object.keys(full!).sort()).toEqual(
      ["amenities", "bathrooms", "bedrooms", "beds", "cancellationPolicy", "city", "cleaningFee", "description", "fromPrice", "highlights", "houseRules", "id", "maxGuests", "name", "photos", "reviewSummary", "reviewTopics", "reviews", "showGuestFavourite", "slug", "state", "tagline", "thingsToKnow", "unavailableAmenities"].sort(),
    );
    expect(full).toMatchObject({ amenities: ["Wifi", "Kitchen"], houseRules: "No smoking", cleaningFee: 500 });
    expect(await getPublicProperty(a.organizationId, "b-live")).toBeNull();
    for (const s of ["a-draft", "a-archived", "a-sample", "missing"]) expect(await getPublicProperty(a.organizationId, s)).toBeNull();
    expect((await listPublicProperties(b.organizationId)).map((p) => p.slug)).toEqual(["b-live"]);
  });
});
