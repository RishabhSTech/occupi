import "server-only";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";

export const SAMPLE_SLUG = "sample-villa";
const SAMPLE_PHOTO = "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1600&q=70";

/** A clearly marked demo home so a new host can explore. It never reaches the public site, calendar links or email matching. */
export async function createSampleProperty(actor: Actor): Promise<{ id: string }> {
  assertCan(actor, "property:write");
  return withTenant(actor, async (tx) => {
    const existing = await tx.property.findFirst({ where: { isSample: true }, select: { id: true } });
    if (existing) return existing;
    const created = await tx.property.create({
      data: {
        organizationId: actor.organizationId, slug: SAMPLE_SLUG, name: "Sample Villa", status: "ACTIVE", isSample: true,
        city: "Goa", state: "Goa", maxGuests: 4, bedrooms: 2, bathrooms: 2, beds: 2, basePrice: 5000, cleaningFee: 500,
        tagline: "An example listing to explore Occupi", description: "This is sample data. Delete it any time.",
        amenities: ["Wifi", "Kitchen", "Air conditioning"],
      },
      select: { id: true },
    });
    await tx.unit.create({
      data: { organizationId: actor.organizationId, propertyId: created.id, name: "Entire home", maxGuests: 4, bedrooms: 2, bathrooms: 2, beds: 2 },
    });
    await tx.propertyPhoto.create({ data: { organizationId: actor.organizationId, propertyId: created.id, url: SAMPLE_PHOTO, alt: "Sample villa", position: 0 } });
    return created;
  });
}

export async function removeSampleData(actor: Actor): Promise<void> {
  assertCan(actor, "property:write");
  await withTenant(actor, async (tx) => {
    const sample = await tx.property.findMany({ where: { isSample: true }, select: { id: true } });
    if (sample.length === 0) return;
    const ids = sample.map((p) => p.id);
    // Reservations restrict deletion of a property, so clear the sample's own bookings first.
    const booked = await tx.reservation.findMany({ where: { propertyId: { in: ids } }, select: { guestId: true } });
    // Money entries, cleanings and reviews hold on to their booking or home, so they go before it.
    const ofSample = { propertyId: { in: ids } };
    await tx.transaction.deleteMany({ where: ofSample });
    await tx.recurringExpense.deleteMany({ where: ofSample });
    await tx.cleaningTask.deleteMany({ where: ofSample });
    await tx.review.deleteMany({ where: ofSample });
    // Booked nights hold on to their booking, so they go before it.
    await tx.inventoryNight.deleteMany({ where: { unit: { propertyId: { in: ids } } } });
    await tx.reservation.deleteMany({ where: { propertyId: { in: ids } } });
    // Then the practice guests, leaving anyone who also has a booking on a real home.
    await tx.guest.deleteMany({ where: { id: { in: booked.map((r) => r.guestId) }, reservations: { none: {} }, reviews: { none: {} } } });
    await tx.property.deleteMany({ where: { id: { in: ids }, isSample: true } });
  });
}
