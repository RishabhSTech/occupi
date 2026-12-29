import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/auth/permissions";
import { adminDb, db } from "@/lib/db/client";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { MAX_PHOTO_BYTES, sniffImageType } from "./photo-file";
import { addPhoto, listPhotos, removePhoto, uploadPhoto } from "./photos";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 1, 2]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56]);

let a: TestOrg;
let b: TestOrg;
let calls: { method: string; url: string }[];
let n = 0;

async function home(org: TestOrg) {
  n += 1;
  return (await adminDb.property.create({ data: { organizationId: org.organizationId, slug: `up-${n}`, name: `up-${n}`, basePrice: 1000 } })).id;
}

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
});
beforeEach(() => {
  calls = [];
  vi.stubEnv("R2_ACCOUNT_ID", "acct123");
  vi.stubEnv("R2_ACCESS_KEY_ID", "test-key-id");
  vi.stubEnv("R2_SECRET_ACCESS_KEY", "test-secret");
  vi.stubEnv("R2_BUCKET", "occupi-photos");
  vi.stubEnv("R2_PUBLIC_URL", "https://photos.example.com");
  vi.stubEnv("R2_ENDPOINT", "");
  // The bucket is the one thing tests cannot reach.
  vi.stubGlobal("fetch", vi.fn(async (url: URL, init: RequestInit) => {
    calls.push({ method: init.method!, url: String(url) });
    return new Response(null, { status: 200 });
  }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("sniffImageType", () => {
  it("reads the type from the file's bytes", () => {
    expect(sniffImageType(jpeg)).toBe("image/jpeg");
    expect(sniffImageType(png)).toBe("image/png");
    expect(sniffImageType(webp)).toBe("image/webp");
    expect(sniffImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImageType(new TextEncoder().encode("GIF89a......"))).toBeNull();
    expect(sniffImageType(new Uint8Array())).toBeNull();
  });
});

describe("uploadPhoto", () => {
  it("stores the file under the organization and property, and adds it to the listing", async () => {
    const p = await home(a);
    await uploadPhoto(a.actor("MANAGER"), p, { bytes: png, alt: "Front" });
    const [photo] = await listPhotos(a.actor("OWNER"), p);
    expect(photo.url).toMatch(new RegExp(`^https://photos\\.example\\.com/${a.organizationId}/${p}/[0-9a-f-]{36}\\.png$`));
    expect(photo.alt).toBe("Front");
    expect(calls).toEqual([{ method: "PUT", url: photo.url.replace("https://photos.example.com", "https://acct123.r2.cloudflarestorage.com/occupi-photos") }]);
  });
  it("rejects files that are not photos, or too large, without storing anything", async () => {
    const p = await home(a);
    const big = new Uint8Array(MAX_PHOTO_BYTES + 1);
    big.set(jpeg);
    await expect(uploadPhoto(a.actor("OWNER"), p, { bytes: new TextEncoder().encode("hello") })).rejects.toThrow(/JPEG, PNG or WebP/);
    await expect(uploadPhoto(a.actor("OWNER"), p, { bytes: big })).rejects.toThrow(/too large/);
    expect(calls).toEqual([]);
  });
  it("is closed to staff and other organizations before anything is stored", async () => {
    const p = await home(a);
    await expect(uploadPhoto(a.actor("STAFF"), p, { bytes: jpeg })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(uploadPhoto(b.actor("OWNER"), p, { bytes: jpeg })).rejects.toBeInstanceOf(NotFoundError);
    expect(calls).toEqual([]);
  });
  it("stores nothing once a property has 12 photos", async () => {
    const p = await home(a);
    for (let i = 0; i < 12; i++) await addPhoto(a.actor("OWNER"), p, { url: `https://x.example.com/${i}.jpg` });
    await expect(uploadPhoto(a.actor("OWNER"), p, { bytes: jpeg })).rejects.toThrow(/at most 12/);
    expect(calls).toEqual([]);
  });
  it("says so when storage is not set up", async () => {
    vi.stubEnv("R2_BUCKET", "");
    await expect(uploadPhoto(a.actor("OWNER"), await home(a), { bytes: jpeg })).rejects.toThrow(/not set up/);
  });
  it("shows a plain message and adds nothing when the bucket fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 500 })));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const p = await home(a);
    await expect(uploadPhoto(a.actor("OWNER"), p, { bytes: jpeg })).rejects.toThrow(/Could not save the photo/);
    expect(await listPhotos(a.actor("OWNER"), p)).toEqual([]);
    vi.restoreAllMocks();
  });
});

describe("removing an uploaded photo", () => {
  it("deletes the stored file", async () => {
    const p = await home(a);
    const { id } = await uploadPhoto(a.actor("OWNER"), p, { bytes: jpeg });
    await removePhoto(a.actor("OWNER"), id);
    expect(calls.map((c) => c.method)).toEqual(["PUT", "DELETE"]);
    expect(calls[1].url).toBe(calls[0].url);
  });
  it("never deletes another organization's file that was pasted as a link", async () => {
    const theirs = await home(b);
    await uploadPhoto(b.actor("OWNER"), theirs, { bytes: jpeg });
    const [photo] = await listPhotos(b.actor("OWNER"), theirs);
    const mine = await addPhoto(a.actor("OWNER"), await home(a), { url: photo.url });
    await removePhoto(a.actor("OWNER"), mine.id);
    expect(calls.map((c) => c.method)).toEqual(["PUT"]);
  });
  it("keeps a file that another photo still uses", async () => {
    const p = await home(a);
    const first = await uploadPhoto(a.actor("OWNER"), p, { bytes: jpeg });
    const [photo] = await listPhotos(a.actor("OWNER"), p);
    await addPhoto(a.actor("OWNER"), p, { url: photo.url });
    await removePhoto(a.actor("OWNER"), first.id);
    expect(calls.map((c) => c.method)).toEqual(["PUT"]);
  });
  it("still removes the photo when the bucket cannot be reached", async () => {
    const p = await home(a);
    const { id } = await uploadPhoto(a.actor("OWNER"), p, { bytes: jpeg });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await removePhoto(a.actor("OWNER"), id);
    expect(await listPhotos(a.actor("OWNER"), p)).toEqual([]);
    vi.restoreAllMocks();
  });
});
