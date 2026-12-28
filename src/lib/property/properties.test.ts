import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db, adminDb } from "@/lib/db/client";
import { ForbiddenError, NotFoundError } from "@/lib/auth/permissions";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { addUnit, createProperty, getProperty, listProperties, setPropertyStatus, updateProperty } from "./properties";

let a: TestOrg;
let b: TestOrg;

const input = {
  name: "Lake View Villa",
  city: "Indore",
  state: "Madhya Pradesh",
  maxGuests: 6,
  bedrooms: 3,
  bathrooms: 2,
  beds: 4,
  basePrice: 8000,
};

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg();
});

afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("createProperty", () => {
  it("creates a draft property with one default unit copying its capacity", async () => {
    const res = await createProperty(a.actor("OWNER"), input);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.property.slug).toBe("lake-view-villa");
    expect(res.property.status).toBe("DRAFT");
    const units = await adminDb.unit.findMany({ where: { propertyId: res.property.id } });
    expect(units).toHaveLength(1);
    expect(units[0]).toMatchObject({ name: "Entire home", maxGuests: 6, bedrooms: 3, bathrooms: 2, beds: 4 });
  });

  it("rejects a duplicate slug in one organization but allows it in another", async () => {
    const first = await createProperty(a.actor("OWNER"), { ...input, name: "Dup", slug: "dup-house" });
    const second = await createProperty(a.actor("MANAGER"), { ...input, name: "Dup 2", slug: "dup-house" });
    const other = await createProperty(b.actor("OWNER"), { ...input, name: "Dup", slug: "dup-house" });
    expect(first.ok).toBe(true);
    expect(second).toEqual({ ok: false, reason: "SLUG_TAKEN" });
    expect(other.ok).toBe(true);
  });

  it("refuses staff and read-only roles", async () => {
    await expect(createProperty(a.actor("STAFF"), input)).rejects.toThrow(ForbiddenError);
    await expect(createProperty(a.actor("OWNER_PORTAL"), input)).rejects.toThrow(ForbiddenError);
  });

  it("rejects invalid input", async () => {
    for (const bad of [
      { ...input, basePrice: -1 },
      { ...input, maxGuests: 0 },
      { ...input, name: "   " },
      { ...input, city: "" },
    ]) {
      expect(await createProperty(a.actor("OWNER"), bad)).toEqual({ ok: false, reason: "INVALID_INPUT" });
    }
  });

  it("rejects a reserved or too-short slug", async () => {
    expect(await createProperty(a.actor("OWNER"), { ...input, slug: "ab" })).toEqual({ ok: false, reason: "SLUG_INVALID" });
    expect(await createProperty(a.actor("OWNER"), { ...input, slug: "admin" })).toEqual({ ok: false, reason: "SLUG_INVALID" });
  });
});

describe("tenant isolation", () => {
  it("lists only the actor's organization's properties", async () => {
    const mine = await listProperties(a.actor("STAFF"));
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((p) => p.organizationId === a.organizationId)).toBe(true);
  });

  it("treats another organization's property as missing", async () => {
    const theirs = await createProperty(b.actor("OWNER"), { ...input, name: "Secret", slug: "secret-place" });
    if (!theirs.ok) throw new Error("setup");
    await expect(getProperty(a.actor("OWNER"), theirs.property.id)).rejects.toThrow(NotFoundError);
    await expect(updateProperty(a.actor("OWNER"), theirs.property.id, { name: "Hacked" })).rejects.toThrow(NotFoundError);
    await expect(setPropertyStatus(a.actor("OWNER"), theirs.property.id, "ACTIVE")).rejects.toThrow(NotFoundError);
    await expect(addUnit(a.actor("OWNER"), theirs.property.id, { name: "x", maxGuests: 1, bedrooms: 1, bathrooms: 1, beds: 1 })).rejects.toThrow(NotFoundError);
    const untouched = await adminDb.property.findUniqueOrThrow({ where: { id: theirs.property.id } });
    expect(untouched.name).toBe("Secret");
  });
});

describe("update and units", () => {
  it("updates fields, changes status and adds a unit for a manager", async () => {
    const created = await createProperty(a.actor("OWNER"), { ...input, name: "Editable", slug: "editable-home" });
    if (!created.ok) throw new Error("setup");
    const id = created.property.id;
    const updated = await updateProperty(a.actor("MANAGER"), id, { basePrice: 9500, description: "Nice" });
    expect(Number(updated.basePrice)).toBe(9500);
    const active = await setPropertyStatus(a.actor("MANAGER"), id, "ACTIVE");
    expect(active.status).toBe("ACTIVE");
    const unit = await addUnit(a.actor("MANAGER"), id, { name: "Annexe", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1 });
    expect(unit.propertyId).toBe(id);
    await expect(updateProperty(a.actor("STAFF"), id, { basePrice: 1 })).rejects.toThrow(ForbiddenError);
  });

  it("a partial update leaves fields it does not mention untouched", async () => {
    const created = await createProperty(a.actor("OWNER"), { ...input, name: "Partial Home", slug: "partial-home", description: "Old text", cleaningFee: 500, addressLine: "12 Lake Rd" });
    if (!created.ok) throw new Error("setup");
    const updated = await updateProperty(a.actor("OWNER"), created.property.id, { basePrice: 9000 });
    expect(updated.description).toBe("Old text");
    expect(updated.addressLine).toBe("12 Lake Rd");
    expect(Number(updated.cleaningFee)).toBe(500);
  });
});
