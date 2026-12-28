import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";

const run = randomUUID().slice(0, 8);
let orgA: string;
let orgB: string;
let propA: string;
let propB: string;
let unitB: string;
let unitA: string;
let guestA: string;
let guestB: string;
let reservationB: string;

beforeAll(async () => {
  const a = await adminDb.organization.create({ data: { slug: `xa-${run}`, name: "A" } });
  const b = await adminDb.organization.create({ data: { slug: `xb-${run}`, name: "B" } });
  [orgA, orgB] = [a.id, b.id];
  propA = (await adminDb.property.create({ data: { organizationId: orgA, slug: "p", name: "A prop" } })).id;
  propB = (await adminDb.property.create({ data: { organizationId: orgB, slug: "p", name: "B prop" } })).id;
  unitB = (
    await adminDb.unit.create({
      data: { organizationId: orgB, propertyId: propB, name: "B unit", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1 },
    })
  ).id;
});

const stay = (organizationId: string, propertyId: string, unitId: string, guestId: string, code: string) => ({
  organizationId, propertyId, unitId, guestId, code,
  checkIn: new Date("2027-02-01"), checkOut: new Date("2027-02-03"), adults: 2, nights: 2,
});

beforeAll(async () => {
  unitA = (
    await adminDb.unit.create({
      data: { organizationId: orgA, propertyId: propA, name: "A unit", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1 },
    })
  ).id;
  guestA = (await adminDb.guest.create({ data: { organizationId: orgA, name: "Guest A" } })).id;
  guestB = (await adminDb.guest.create({ data: { organizationId: orgB, name: "Guest B" } })).id;
  reservationB = (await adminDb.reservation.create({ data: stay(orgB, propB, unitB, guestB, "CODE1") })).id;
});

afterAll(async () => {
  await adminDb.organization.deleteMany({ where: { id: { in: [orgA, orgB] } } });
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("cross-tenant references are impossible", () => {
  it("rejects an inventory night in A that points at B's unit", async () => {
    await expect(
      withTenant({ organizationId: orgA }, (tx) =>
        tx.inventoryNight.create({ data: { organizationId: orgA, unitId: unitB, date: new Date("2027-01-01") } }),
      ),
    ).rejects.toThrow();
  });

  it("rejects a unit in A that points at B's property", async () => {
    await expect(
      withTenant({ organizationId: orgA }, (tx) =>
        tx.unit.create({
          data: { organizationId: orgA, propertyId: propB, name: "x", maxGuests: 1, bedrooms: 1, bathrooms: 1, beds: 1 },
        }),
      ),
    ).rejects.toThrow();
  });

  it("rejects a daily rate in A that points at B's property", async () => {
    await expect(
      withTenant({ organizationId: orgA }, (tx) =>
        tx.dailyRate.create({ data: { organizationId: orgA, propertyId: propB, date: new Date("2027-01-01"), price: 100 } }),
      ),
    ).rejects.toThrow();
  });

  it("still allows same-organization references", async () => {
    const unit = await withTenant({ organizationId: orgA }, (tx) =>
      tx.unit.create({
        data: { organizationId: orgA, propertyId: propA, name: "ok", maxGuests: 1, bedrooms: 1, bathrooms: 1, beds: 1 },
      }),
    );
    expect(unit.propertyId).toBe(propA);
  });

  it("rejects a reservation in A that uses B's guest or B's unit", async () => {
    await expect(
      withTenant({ organizationId: orgA }, (tx) =>
        tx.reservation.create({ data: stay(orgA, propA, unitA, guestB, "X1") }),
      ),
    ).rejects.toThrow();
    await expect(
      withTenant({ organizationId: orgA }, (tx) =>
        tx.reservation.create({ data: stay(orgA, propA, unitB, guestA, "X2") }),
      ),
    ).rejects.toThrow();
  });

  it("rejects an inventory night in A that points at B's reservation", async () => {
    await expect(
      withTenant({ organizationId: orgA }, (tx) =>
        tx.inventoryNight.create({
          data: { organizationId: orgA, unitId: unitA, date: new Date("2027-02-01"), reservationId: reservationB },
        }),
      ),
    ).rejects.toThrow();
  });

  it("makes reservation codes unique per organization only", async () => {
    await withTenant({ organizationId: orgA }, (tx) =>
      tx.reservation.create({ data: stay(orgA, propA, unitA, guestA, "CODE1") }),
    );
    await expect(
      withTenant({ organizationId: orgA }, (tx) =>
        tx.reservation.create({ data: stay(orgA, propA, unitA, guestA, "CODE1") }),
      ),
    ).rejects.toThrow();
  });
});

describe("calendar feeds and export tokens", () => {
  it("rejects a feed in A that points at B's unit", async () => {
    await expect(
      withTenant({ organizationId: orgA }, (tx) =>
        tx.calendarFeed.create({ data: { organizationId: orgA, unitId: unitB, source: "AIRBNB", urlEncrypted: "x" } }),
      ),
    ).rejects.toThrow();
  });

  it("rejects an inventory night in A that points at B's feed", async () => {
    const feedB = await adminDb.calendarFeed.create({ data: { organizationId: orgB, unitId: unitB, source: "AIRBNB", urlEncrypted: "x" } });
    await expect(
      withTenant({ organizationId: orgA }, (tx) =>
        tx.inventoryNight.create({ data: { organizationId: orgA, unitId: unitA, date: new Date("2027-04-01"), feedId: feedB.id } }),
      ),
    ).rejects.toThrow();
  });

  it("hides tokens from other tenants and from no-context reads, but a presented token finds its row", async () => {
    await adminDb.exportToken.create({ data: { organizationId: orgB, unitId: unitB, source: "AIRBNB", token: `tok-${run}` } });
    expect(await withTenant({ organizationId: orgA }, (tx) => tx.exportToken.findMany())).toEqual([]);
    expect(await withTenant({}, (tx) => tx.exportToken.findMany())).toEqual([]);
    const found = await withTenant({}, async (tx) => {
      await tx.$executeRaw`select set_config('app.export_token', ${`tok-${run}`}, true)`;
      return tx.exportToken.findMany();
    });
    expect(found.map((t) => t.organizationId)).toEqual([orgB]);
    const wrong = await withTenant({}, async (tx) => {
      await tx.$executeRaw`select set_config('app.export_token', 'nope', true)`;
      return tx.exportToken.findMany();
    });
    expect(wrong).toEqual([]);
  });

  it("deletes a feed's nights with the feed but leaves other nights", async () => {
    const feed = await adminDb.calendarFeed.create({ data: { organizationId: orgA, unitId: unitA, source: "AGODA", urlEncrypted: "x" } });
    await adminDb.inventoryNight.create({ data: { organizationId: orgA, unitId: unitA, date: new Date("2027-05-01"), feedId: feed.id } });
    await adminDb.inventoryNight.create({ data: { organizationId: orgA, unitId: unitA, date: new Date("2027-05-02"), blockReason: "manual" } });
    await adminDb.calendarFeed.delete({ where: { id: feed.id } });
    const left = await adminDb.inventoryNight.findMany({ where: { unitId: unitA, date: { gte: new Date("2027-05-01"), lte: new Date("2027-05-02") } } });
    expect(left.map((n) => n.blockReason)).toEqual(["manual"]);
  });
});

describe("processed emails", () => {
  it("rejects a processed email in A that points at B's reservation", async () => {
    await expect(
      withTenant({ organizationId: orgA }, (tx) =>
        tx.processedEmail.create({
          data: { organizationId: orgA, emailMessageId: "m1", receivedAt: new Date(), fromAddress: "x@airbnb.com", subject: "s", classification: "OTHER", status: "PROCESSED", reservationId: reservationB },
        }),
      ),
    ).rejects.toThrow();
  });

  it("makes the Message-ID unique per organization only", async () => {
    const data = (organizationId: string) => ({ organizationId, emailMessageId: "same", receivedAt: new Date(), fromAddress: "x@airbnb.com", subject: "s", classification: "OTHER" as const, status: "PROCESSED" as const });
    await withTenant({ organizationId: orgA }, (tx) => tx.processedEmail.create({ data: data(orgA) }));
    await withTenant({ organizationId: orgB }, (tx) => tx.processedEmail.create({ data: data(orgB) }));
    await expect(withTenant({ organizationId: orgA }, (tx) => tx.processedEmail.create({ data: data(orgA) }))).rejects.toThrow();
  });
});

describe("property photos", () => {
  it("rejects a photo in A that points at B's property", async () => {
    await expect(
      adminDb.propertyPhoto.create({ data: { organizationId: orgA, propertyId: propB, url: "https://x.test/a.jpg", position: 0 } }),
    ).rejects.toThrow();
  });
});

describe("enquiries", () => {
  it("rejects an enquiry in A that points at B's property", async () => {
    await expect(
      adminDb.enquiry.create({
        data: { organizationId: orgA, propertyId: propB, guestName: "x", guestPhone: "1234567", checkIn: new Date("2027-02-01"), checkOut: new Date("2027-02-02"), guests: 1 },
      }),
    ).rejects.toThrow();
  });
});
