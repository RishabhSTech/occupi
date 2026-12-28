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
});
