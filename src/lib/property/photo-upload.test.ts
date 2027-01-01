import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { createProperty } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";

const stored: string[] = [];
const deleted: string[] = [];
vi.mock("@/lib/storage/object-store", () => ({
  putObject: async (key: string) => void stored.push(key),
  getObject: async () => new ArrayBuffer(3),
  deleteObjects: async (keys: (string | null)[]) => void deleted.push(...keys.filter((k): k is string => !!k)),
}));

const { removePhoto, uploadPhoto } = await import("./photos");
const { GET } = await import("@/app/media/[...key]/route");

let org: TestOrg;
let propertyId: string;
const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0x00]);
const serve = (key: string) => GET(new Request("http://x"), { params: Promise.resolve({ key: key.split("/") }) });

beforeAll(async () => {
  org = await makeOrg(["OWNER"]);
  const made = await createProperty(org.actor("OWNER"), { name: "Photo Home", city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 10_000 });
  if (!made.ok) throw new Error("setup");
  propertyId = made.property.id;
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("uploading a property photo", () => {
  it("stores the file, serves it, and removes it with the photo", async () => {
    const { id } = await uploadPhoto(org.actor("OWNER"), propertyId, jpg);
    const row = await adminDb.propertyPhoto.findUniqueOrThrow({ where: { id } });
    expect(row.url).toBe(`/media/${stored[0]}`);
    const res = await serve(stored[0]!);
    expect([res.status, res.headers.get("content-type")]).toEqual([200, "image/jpeg"]);
    await removePhoto(org.actor("OWNER"), id);
    expect(deleted).toEqual([stored[0]]);
  });

  it("refuses anything that is not a photo", async () => {
    await expect(uploadPhoto(org.actor("OWNER"), propertyId, new TextEncoder().encode("%PDF-1.4"))).rejects.toThrow("JPG");
    expect(stored).toHaveLength(1);
  });

  it("never serves a guest's ID, which sits in the same storage", async () => {
    expect((await serve(`checkin/${org.organizationId}/res/00000000-0000-0000-0000-000000000000.jpg`)).status).toBe(404);
    expect((await serve(`photos/../checkin/a.jpg`)).status).toBe(404);
  });
});
