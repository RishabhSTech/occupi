import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { createProperty, updateProperty } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";

let a: TestOrg;
let id: string;
beforeAll(async () => {
  a = await makeOrg();
  const res = await createProperty(a.actor("OWNER"), { name: "Detail Home", city: "Indore", state: "MP", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1, basePrice: 2000 });
  if (!res.ok) throw new Error("setup");
  id = res.property.id;
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("listing details", () => {
  it("saves tagline, amenities, house rules and cancellation policy", async () => {
    const p = await updateProperty(a.actor("OWNER"), id, { tagline: "Quiet lakeside stay", amenities: ["Wifi", " Pool "], houseRules: "No smoking", cancellationPolicy: "Free until 7 days before" });
    expect(p).toMatchObject({ tagline: "Quiet lakeside stay", amenities: ["Wifi", "Pool"], houseRules: "No smoking", cancellationPolicy: "Free until 7 days before" });
  });
  it("rejects over-long or oversized values", async () => {
    await expect(updateProperty(a.actor("OWNER"), id, { tagline: "x".repeat(121) })).rejects.toThrow();
    await expect(updateProperty(a.actor("OWNER"), id, { amenities: Array.from({ length: 121 }, (_, i) => `a${i}`) })).rejects.toThrow();
    await expect(updateProperty(a.actor("OWNER"), id, { amenities: ["x".repeat(61)] })).rejects.toThrow();
    await expect(updateProperty(a.actor("OWNER"), id, { houseRules: "x".repeat(2001) })).rejects.toThrow();
  });
  it("saves highlights, things to know, check-in times and what is not included", async () => {
    const p = await updateProperty(a.actor("OWNER"), id, {
      highlights: [{ code: "SELF_CHECK_IN", subtitle: null }],
      thingsToKnow: [{ group: "HOUSE_RULES", code: "NO_SMOKING", label: "No smoking" }],
      unavailableAmenities: ["TV"],
      checkInFrom: "1:00 pm",
      isGuestFavourite: true,
    });
    expect(p).toMatchObject({ highlights: [{ code: "SELF_CHECK_IN", subtitle: null }], unavailableAmenities: ["TV"], checkInFrom: "1:00 pm", isGuestFavourite: true });
    expect(p.thingsToKnow).toEqual([{ group: "HOUSE_RULES", code: "NO_SMOKING", label: "No smoking" }]);
    await expect(updateProperty(a.actor("OWNER"), id, { highlights: Array.from({ length: 7 }, () => ({ code: "SELF_CHECK_IN", subtitle: null })) })).rejects.toThrow();
  });
  it("keeps the single unit's capacity in step with the home", async () => {
    await updateProperty(a.actor("OWNER"), id, { maxGuests: 6, bedrooms: 3, beds: 3, bathrooms: 2 });
    const unit = await adminDb.unit.findFirstOrThrow({ where: { propertyId: id } });
    expect(unit).toMatchObject({ maxGuests: 6, bedrooms: 3, beds: 3, bathrooms: 2 });
  });
  it("keeps existing details when another field is edited", async () => {
    await updateProperty(a.actor("OWNER"), id, { name: "Detail Home 2" });
    expect((await adminDb.property.findUniqueOrThrow({ where: { id } })).amenities).toEqual(["Wifi", "Pool"]);
  });
});
