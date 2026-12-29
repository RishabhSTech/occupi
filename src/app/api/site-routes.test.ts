import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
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

describe("photo upload route", () => {
  const upload = async (org: TestOrg, role: "OWNER" | "STAFF" | null, body: Uint8Array, type = "image/jpeg") => {
    const { NextRequest } = await import("next/server");
    const signedIn = await apiRequest(org, role ? org.actor(role) : null, `/api/properties/${propertyId}/photos`);
    const headers = new Headers(signedIn.headers);
    headers.set("content-type", type);
    return new NextRequest(`${signedIn.url}?alt=Porch`, { method: "POST", headers, body: body as BodyInit });
  };
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]);

  beforeAll(() => {
    vi.stubEnv("R2_ACCOUNT_ID", "acct123");
    vi.stubEnv("R2_ACCESS_KEY_ID", "test-key-id");
    vi.stubEnv("R2_SECRET_ACCESS_KEY", "test-secret");
    vi.stubEnv("R2_BUCKET", "occupi-photos");
    vi.stubEnv("R2_PUBLIC_URL", "https://photos.example.com");
    vi.stubEnv("R2_ENDPOINT", "");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 200 })));
  });
  afterAll(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("accepts a photo file from an owner", async () => {
    const res = await photoPOST(await upload(a, "OWNER", jpeg), ctx(propertyId));
    expect(res.status).toBe(201);
    const row = await adminDb.propertyPhoto.findUniqueOrThrow({ where: { id: (await res.json()).id } });
    expect(row.url.startsWith(`https://photos.example.com/${a.organizationId}/${propertyId}/`)).toBe(true);
    expect(row.alt).toBe("Porch");
  });
  it("is closed to anonymous visitors, staff and other organizations", async () => {
    expect((await photoPOST(await upload(a, null, jpeg), ctx(propertyId))).status).toBe(401);
    expect((await photoPOST(await upload(a, "STAFF", jpeg), ctx(propertyId))).status).toBe(403);
    expect((await photoPOST(await upload(b, "OWNER", jpeg), ctx(propertyId))).status).toBe(404);
  });
  it("answers 400 to a non-photo and 413 to an oversized file", async () => {
    expect((await photoPOST(await upload(a, "OWNER", new TextEncoder().encode("<svg/>")), ctx(propertyId))).status).toBe(400);
    expect((await photoPOST(await upload(a, "OWNER", new Uint8Array(4 * 1024 * 1024 + 1)), ctx(propertyId))).status).toBe(413);
  });
});
