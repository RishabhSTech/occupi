import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/auth/permissions";
import { adminDb, db } from "@/lib/db/client";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { getPublicProperty, listPublicProperties } from "@/lib/site/public";
import { addPhoto, listPhotos, removePhoto, reorderPhotos } from "./photos";

let a: TestOrg;
let b: TestOrg;
let pa: string;
let pb: string;
const u = (n: number) => `https://images.example.com/p/${n}.jpg`;

async function home(org: TestOrg, slug: string) {
  return (await adminDb.property.create({ data: { organizationId: org.organizationId, slug, name: slug, status: "ACTIVE", basePrice: 1000 } })).id;
}
beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
  pa = await home(a, "pa");
  pb = await home(b, "pb");
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("photos", () => {
  it("adds in order, lists in order, and shows on the public site in that order", async () => {
    await addPhoto(a.actor("OWNER"), pa, { url: u(1), alt: "Front" });
    await addPhoto(a.actor("MANAGER"), pa, { url: u(2) });
    expect((await listPhotos(a.actor("STAFF"), pa)).map((p) => p.url)).toEqual([u(1), u(2)]);
    const pub = await getPublicProperty(a.organizationId, "pa");
    expect(pub?.photos).toEqual([{ url: u(1), alt: "Front" }, { url: u(2), alt: "" }]);
    expect((await listPublicProperties(a.organizationId))[0].photos[0]).toEqual({ url: u(1), alt: "Front" });
  });
  it("caps a property at 12 photos", async () => {
    const c = await home(a, "pc");
    for (let i = 0; i < 12; i++) await addPhoto(a.actor("OWNER"), c, { url: u(i) });
    await expect(addPhoto(a.actor("OWNER"), c, { url: u(99) })).rejects.toThrow(/at most 12/);
  });
  it("accepts only https URLs", async () => {
    for (const url of ["http://x.test/a.jpg", "javascript:alert(1)", "data:image/png;base64,AAAA", "not a url", `https://x.test/${"a".repeat(500)}`]) {
      await expect(addPhoto(a.actor("OWNER"), pa, { url })).rejects.toMatchObject({ constructor: Error });
    }
  });
  it("reorders, and a missing or foreign id changes nothing", async () => {
    const d = await home(a, "pd");
    const ids = [(await addPhoto(a.actor("OWNER"), d, { url: u(1) })).id, (await addPhoto(a.actor("OWNER"), d, { url: u(2) })).id, (await addPhoto(a.actor("OWNER"), d, { url: u(3) })).id];
    await reorderPhotos(a.actor("OWNER"), d, [ids[2], ids[0], ids[1]]);
    expect((await listPhotos(a.actor("OWNER"), d)).map((p) => p.id)).toEqual([ids[2], ids[0], ids[1]]);
    const foreign = (await addPhoto(b.actor("OWNER"), pb, { url: u(7) })).id;
    await expect(reorderPhotos(a.actor("OWNER"), d, [ids[0], ids[1], foreign])).rejects.toThrow();
    await expect(reorderPhotos(a.actor("OWNER"), d, [ids[0], ids[1]])).rejects.toThrow();
    expect((await listPhotos(a.actor("OWNER"), d)).map((p) => p.id)).toEqual([ids[2], ids[0], ids[1]]);
  });
  it("removes a photo and closes the gap", async () => {
    const e = await home(a, "pe");
    const first = await addPhoto(a.actor("OWNER"), e, { url: u(1) });
    await addPhoto(a.actor("OWNER"), e, { url: u(2) });
    await removePhoto(a.actor("OWNER"), first.id);
    const left = await listPhotos(a.actor("OWNER"), e);
    expect(left.map((p) => p.url)).toEqual([u(2)]);
    const next = await addPhoto(a.actor("OWNER"), e, { url: u(3) });
    expect(next.id).toBeTruthy();
    expect((await listPhotos(a.actor("OWNER"), e)).map((p) => p.url)).toEqual([u(2), u(3)]);
  });
  it("is closed to staff and to other organizations", async () => {
    await expect(addPhoto(a.actor("STAFF"), pa, { url: u(5) })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(addPhoto(b.actor("OWNER"), pa, { url: u(5) })).rejects.toThrow();
    const mine = (await addPhoto(a.actor("OWNER"), pa, { url: u(6) })).id;
    await expect(removePhoto(b.actor("OWNER"), mine)).rejects.toThrow();
    expect(await listPhotos(b.actor("OWNER"), pa).catch(() => [])).toEqual([]);
  });
  it("is deleted with the property", async () => {
    const f = await home(a, "pf");
    await addPhoto(a.actor("OWNER"), f, { url: u(1) });
    await adminDb.property.delete({ where: { id: f } });
    expect(await adminDb.propertyPhoto.count({ where: { propertyId: f } })).toBe(0);
  });
});
