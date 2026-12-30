import "server-only";
import type { BookingSource } from "@prisma/client";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { createReservation } from "@/lib/booking/reservations";
import { addDays, todayIST } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import { createSampleProperty } from "./sample";

/**
 * Practice data: two sample homes with stays around today, a closed night, a weekend price and two
 * requests. Everything hangs off isSample homes, so it never reaches the public site, calendar links
 * or payment counts, nothing is sent to anyone, and removeSampleData() takes it all away.
 */

type Stay = [home: 0 | 1, from: number, to: number, guest: number, source: BookingSource, status?: "PENDING"];

const GUESTS = ["Asha", "Vikram", "Neha", "Rahul", "Priya", "Arjun"].map((name, i) => ({
  name: `${name} (test)`,
  email: `test.${name.toLowerCase()}@example.com`,
  phone: `+91 00000 0000${i + 1}`,
}));

// Days are counted from today.
const STAYS: Stay[] = [
  [0, -10, -7, 0, "DIRECT"],
  [0, -3, 0, 1, "AIRBNB"],
  [0, 0, 3, 2, "DIRECT"],
  [0, 5, 8, 3, "BOOKING_COM"],
  [0, 12, 14, 4, "AGODA", "PENDING"],
  [1, -8, -5, 5, "DIRECT"],
  [1, -1, 2, 0, "AIRBNB"],
  [1, 2, 4, 1, "DIRECT", "PENDING"],
  [1, 6, 10, 2, "BOOKING_COM"],
  [1, 15, 18, 3, "AIRBNB"],
];

async function sampleCottage(actor: Actor): Promise<{ id: string }> {
  return withTenant(actor, async (tx) => {
    const existing = await tx.property.findFirst({ where: { isSample: true, slug: "sample-cottage" }, select: { id: true } });
    if (existing) return existing;
    const home = { maxGuests: 3, bedrooms: 1, bathrooms: 1, beds: 1 };
    const created = await tx.property.create({
      data: {
        ...home, organizationId: actor.organizationId, slug: "sample-cottage", name: "Sample Cottage", status: "ACTIVE", isSample: true,
        city: "Manali", state: "Himachal Pradesh", basePrice: 3200, cleaningFee: 300, tagline: "A second example home", description: "This is test data. Remove it any time.",
      },
      select: { id: true },
    });
    await tx.unit.create({ data: { ...home, organizationId: actor.organizationId, propertyId: created.id, name: "Entire home" } });
    return created;
  });
}

export async function loadTestData(actor: Actor, now: Date = new Date()): Promise<{ id: string }> {
  assertCan(actor, "property:write");
  const villa = await createSampleProperty(actor);
  const cottage = await sampleCottage(actor);
  const homes = [villa.id, cottage.id];
  const already = await withTenant(actor, (tx) => tx.reservation.count({ where: { propertyId: { in: homes } } }));
  if (already > 0) return villa;

  const today = todayIST(now);
  const past: string[] = [];
  for (const [home, from, to, guest, source, status] of STAYS) {
    const made = await createReservation(actor, {
      propertyId: homes[home], checkIn: addDays(today, from), checkOut: addDays(today, to), adults: 2,
      guest: GUESTS[guest], source, status: status ?? "CONFIRMED",
    });
    if (to < 0) past.push(made.id);
  }

  await withTenant(actor, async (tx) => {
    const org = actor.organizationId;
    await tx.reservation.updateMany({ where: { id: { in: past } }, data: { status: "COMPLETED" } });
    const unit = await tx.unit.findFirstOrThrow({ where: { propertyId: villa.id }, select: { id: true } });
    await tx.cleaningTask.create({ data: { organizationId: org, propertyId: villa.id, scheduledDate: today, notes: "Change the bed linen (test)" } });
    await tx.maintenanceTask.create({ data: { organizationId: org, propertyId: cottage.id, title: "Leaking tap in the bathroom (test)", priority: "MEDIUM", status: "OPEN" } });
    await tx.review.create({ data: { organizationId: org, propertyId: villa.id, authorName: "Asha (test)", rating: 5, source: "DIRECT", body: "Lovely stay, very clean. (test review)" } });
    await tx.inventoryNight.createMany({
      data: [9, 10].map((n) => ({ organizationId: org, unitId: unit.id, date: addDays(today, n), blockReason: "Deep clean" })),
      skipDuplicates: true,
    });
    await tx.pricingRule.create({ data: { organizationId: org, propertyId: villa.id, name: "Weekend price", type: "WEEKEND", adjustmentType: "PERCENT", adjustmentValue: 20 } });
    await tx.enquiry.createMany({
      data: [
        { propertyId: villa.id, guestName: "Meera (test)", guestEmail: "test.meera@example.com", checkIn: addDays(today, 20), checkOut: addDays(today, 23), guests: 4, message: "Is early check-in possible? (test request)" },
        { propertyId: cottage.id, guestName: "Kabir (test)", guestEmail: "test.kabir@example.com", checkIn: addDays(today, 24), checkOut: addDays(today, 26), guests: 2, message: "Do you allow pets? (test request)" },
      ].map((e) => ({ ...e, organizationId: org, guestPhone: "+91 00000 00009" })),
    });
  });
  return villa;
}

export async function hasTestData(actor: Actor): Promise<boolean> {
  return (await withTenant(actor, (tx) => tx.property.count({ where: { isSample: true } }))) > 0;
}
