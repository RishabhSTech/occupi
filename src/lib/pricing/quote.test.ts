import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { parseISODate as d } from "@/lib/dates";
import { ForbiddenError, NotFoundError } from "@/lib/auth/permissions";
import { createProperty } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { DEFAULT_DYNAMIC_PRICING } from "./settings";
import { clearDailyRate, deletePricingRule, saveDynamicPricing, setDailyRate, upsertPricingRule } from "./manage";
import { quoteForActor } from "./quote";

let a: TestOrg;
let b: TestOrg;
const base = { city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 10_000 };
const owner = () => a.actor("OWNER");

async function newProperty(org: TestOrg, name: string, status: "DRAFT" | "ACTIVE" = "DRAFT") {
  const res = await createProperty(org.actor("OWNER"), { ...base, name });
  if (!res.ok) throw new Error("setup");
  if (status === "ACTIVE") await adminDb.property.update({ where: { id: res.property.id }, data: { status } });
  return res.property.id;
}
async function occupy(org: TestOrg, propertyId: string, date: string, withReservation = false) {
  const unit = await adminDb.unit.findFirstOrThrow({ where: { propertyId } });
  let reservationId: string | null = null;
  if (withReservation) {
    const guest = await adminDb.guest.create({ data: { organizationId: org.organizationId, name: "G" } });
    const r = await adminDb.reservation.create({
      data: {
        organizationId: org.organizationId, propertyId, unitId: unit.id, guestId: guest.id,
        code: `Q${Math.random().toString(36).slice(2, 8)}`, checkIn: d(date), checkOut: d(date), adults: 1, nights: 1,
      },
    });
    reservationId = r.id;
  }
  await adminDb.inventoryNight.create({ data: { organizationId: org.organizationId, unitId: unit.id, date: d(date), reservationId } });
}

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg();
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("quoteForActor", () => {
  it("applies a weekend rule and lets a per-date rate win", async () => {
    const p = await newProperty(a, "Rules Home");
    await upsertPricingRule(owner(), p, { name: "Weekend", type: "WEEKEND", adjustmentType: "PERCENT", adjustmentValue: 10 });
    await setDailyRate(owner(), p, d("2027-01-02"), 7000);
    const q = await quoteForActor(a.actor("STAFF"), p, d("2027-01-01"), d("2027-01-04")); // Fri, Sat, Sun
    expect(q.nights.map((n) => n.price)).toEqual([11_000, 7_000, 10_000]);
    expect(q.subtotal).toBe(28_000);
    expect(q.taxes).toBe(0);
    await clearDailyRate(owner(), p, d("2027-01-02"));
    expect((await quoteForActor(owner(), p, d("2027-01-01"), d("2027-01-04"))).subtotal).toBe(32_000);
  });

  it("adds GST only with the add-on and a GSTIN, at the rate for each night", async () => {
    const org = await makeOrg();
    const p = await newProperty(org, "GST Home");
    const quote = () => quoteForActor(org.actor("OWNER"), p, d("2027-01-04"), d("2027-01-06"));
    await adminDb.organization.update({ where: { id: org.organizationId }, data: { gstin: "23ABCDE1234F1Z5" } });
    expect((await quote()).taxes).toBe(0);
    await adminDb.subscription.update({ where: { organizationId: org.organizationId }, data: { gstAddon: true } });
    expect(await quote()).toMatchObject({ subtotal: 20_000, taxes: 3_600, total: 23_600 }); // Rs 10,000 a night: 18%
    await adminDb.property.update({ where: { id: p }, data: { basePrice: 7_500 } });
    expect((await quote()).taxes).toBe(750); // up to Rs 7,500 a night: 5%
    await adminDb.organization.update({ where: { id: org.organizationId }, data: { gstin: "" } });
    expect((await quote()).taxes).toBe(0);
  });

  it("stops applying a deleted rule", async () => {
    const p = await newProperty(a, "Delete Rule Home");
    const rule = await upsertPricingRule(owner(), p, { name: "Fri", type: "FRIDAY", adjustmentType: "FIXED", adjustmentValue: 500 });
    expect((await quoteForActor(owner(), p, d("2027-01-01"), d("2027-01-02"))).subtotal).toBe(10_500);
    await deletePricingRule(owner(), rule.id);
    expect((await quoteForActor(owner(), p, d("2027-01-01"), d("2027-01-02"))).subtotal).toBe(10_000);
  });

  it("discounts a gap night only when dynamic pricing is on", async () => {
    const p = await newProperty(a, "Gap Home");
    await occupy(a, p, "2027-02-01");
    await occupy(a, p, "2027-02-03");
    const off = await quoteForActor(owner(), p, d("2027-02-02"), d("2027-02-03"));
    expect(off.nights[0].price).toBe(10_000);
    await saveDynamicPricing(owner(), p, { ...DEFAULT_DYNAMIC_PRICING, isEnabled: true, demandEnabled: false });
    const on = await quoteForActor(owner(), p, d("2027-02-02"), d("2027-02-03"));
    expect(on.nights[0].price).toBe(8_500);
    expect(on.nights[0].appliedRules).toEqual(["Gap night -15%"]);
  });

  it("measures demand only across the organization's own other active properties", async () => {
    const p = await newProperty(a, "Demand Home", "ACTIVE");
    await saveDynamicPricing(owner(), p, { ...DEFAULT_DYNAMIC_PRICING, isEnabled: true, gapEnabled: false });
    const foreign = await newProperty(b, "Foreign Busy", "ACTIVE");
    await occupy(b, foreign, "2027-03-05", true); // another host is fully booked: must not matter
    const before = await quoteForActor(owner(), p, d("2027-03-05"), d("2027-03-06"));
    expect(before.nights[0].appliedRules).toEqual([]);

    const sibling = await newProperty(a, "Sibling", "ACTIVE");
    await occupy(a, sibling, "2027-03-05", true); // own portfolio fully booked that night
    const after = await quoteForActor(owner(), p, d("2027-03-05"), d("2027-03-06"));
    expect(after.nights[0].appliedRules).toEqual(["High demand +15%"]);
    expect(after.nights[0].price).toBe(11_500);
  });

  it("rejects a stay that does not end after it starts", async () => {
    const p = await newProperty(a, "Bad Range Home");
    await expect(quoteForActor(owner(), p, d("2027-04-05"), d("2027-04-05"))).rejects.toThrow("Check-out must be after check-in");
  });

  it("refuses to price an absurdly long stay", async () => {
    const p = await newProperty(a, "Quote Long Home");
    await expect(quoteForActor(owner(), p, d("2027-01-01"), d("9999-12-31"))).rejects.toThrow("at most 365 nights");
  });

  it("treats another organization's property as missing", async () => {
    const p = await newProperty(b, "Theirs");
    await expect(quoteForActor(owner(), p, d("2027-04-01"), d("2027-04-02"))).rejects.toThrow(NotFoundError);
    await expect(setDailyRate(owner(), p, d("2027-04-01"), 1)).rejects.toThrow(NotFoundError);
  });
});

describe("pricing management permissions", () => {
  it("refuses staff and read-only roles", async () => {
    const p = await newProperty(a, "Perm Home");
    await expect(setDailyRate(a.actor("STAFF"), p, d("2027-05-01"), 100)).rejects.toThrow(ForbiddenError);
    await expect(saveDynamicPricing(a.actor("OWNER_PORTAL"), p, DEFAULT_DYNAMIC_PRICING)).rejects.toThrow(ForbiddenError);
    await expect(upsertPricingRule(a.actor("STAFF"), p, { name: "x", type: "WEEKEND", adjustmentType: "PERCENT", adjustmentValue: 1 })).rejects.toThrow(ForbiddenError);
  });

  it("rejects a negative daily rate", async () => {
    const p = await newProperty(a, "Neg Home");
    await expect(setDailyRate(owner(), p, d("2027-05-01"), -5)).rejects.toThrow();
  });
});
