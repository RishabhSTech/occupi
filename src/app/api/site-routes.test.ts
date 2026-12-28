import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { apiRequest, cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { GET as brandingGET, PATCH as brandingPATCH } from "./branding/route";
import { POST as photoPOST, PATCH as photoReorder } from "./properties/[id]/photos/route";
import { DELETE as photoDELETE } from "./properties/[id]/photos/[photoId]/route";

let a: TestOrg;
let b: TestOrg;
let propertyId: string;
const branding = { name: "New Name", tagline: "Hello", brandColor: "#112233", contactPhone: "+91 99999 11111", contactEmail: "", whatsapp: "" };

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
  propertyId = (await adminDb.property.create({ data: { organizationId: a.organizationId, slug: "site-routes", name: "Site Routes", maxGuests: 2, basePrice: 1000 } })).id;
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

const ctx = (id: string, photoId?: string) => ({ params: Promise.resolve({ id, photoId: photoId ?? "" }) });

describe("branding routes", () => {
  it("is 401 anonymous and 403 for non-members", async () => {
    expect((await brandingGET(await apiRequest(a, null, "/api/branding"))).status).toBe(401);
    expect((await brandingGET(await apiRequest(a, b.actor("OWNER"), "/api/branding"))).status).toBe(403);
  });
  it("lets staff read but not write, and owners write", async () => {
    expect((await brandingGET(await apiRequest(a, a.actor("STAFF"), "/api/branding"))).status).toBe(200);
    expect((await brandingPATCH(await apiRequest(a, a.actor("STAFF"), "/api/branding", { method: "PATCH", body: branding }))).status).toBe(403);
    expect((await brandingPATCH(await apiRequest(a, a.actor("OWNER"), "/api/branding", { method: "PATCH", body: branding }))).status).toBe(200);
    expect((await adminDb.organization.findUniqueOrThrow({ where: { id: a.organizationId } })).name).toBe("New Name");
    expect((await adminDb.organization.findUniqueOrThrow({ where: { id: b.organizationId } })).name).not.toBe("New Name");
  });
  it("rejects bad colours with 400", async () => {
    expect((await brandingPATCH(await apiRequest(a, a.actor("OWNER"), "/api/branding", { method: "PATCH", body: { ...branding, brandColor: "red" } }))).status).toBe(400);
  });
});

describe("photo routes", () => {
  it("adds, reorders and removes photos for owners, and is closed to staff and other orgs", async () => {
    const add = (actorOrg: TestOrg, role: "OWNER" | "STAFF", url: string) =>
      apiRequest(actorOrg, actorOrg.actor(role), `/api/properties/${propertyId}/photos`, { method: "POST", body: { url, alt: "x" } });
    expect((await photoPOST(await add(a, "STAFF", "https://i.example.com/1.jpg"), ctx(propertyId))).status).toBe(403);
    expect((await photoPOST(await add(b, "OWNER", "https://i.example.com/1.jpg"), ctx(propertyId))).status).toBe(404);
    expect((await photoPOST(await add(a, "OWNER", "http://i.example.com/1.jpg"), ctx(propertyId))).status).toBe(400);
    const one = await (await photoPOST(await add(a, "OWNER", "https://i.example.com/1.jpg"), ctx(propertyId))).json();
    const two = await (await photoPOST(await add(a, "OWNER", "https://i.example.com/2.jpg"), ctx(propertyId))).json();
    const reorder = await apiRequest(a, a.actor("OWNER"), `/api/properties/${propertyId}/photos`, { method: "PATCH", body: { order: [two.id, one.id] } });
    expect((await photoReorder(reorder, ctx(propertyId))).status).toBe(200);
    expect((await adminDb.propertyPhoto.findUniqueOrThrow({ where: { id: two.id } })).position).toBe(0);
    const del = (org: TestOrg, id: string) => apiRequest(org, org.actor("OWNER"), `/api/properties/${propertyId}/photos/${id}`, { method: "DELETE" });
    expect((await photoDELETE(await del(b, one.id), ctx(propertyId, one.id))).status).toBe(404);
    expect((await photoDELETE(await del(a, one.id), ctx(propertyId, one.id))).status).toBe(200);
    expect(await adminDb.propertyPhoto.count({ where: { propertyId } })).toBe(1);
  });
});
