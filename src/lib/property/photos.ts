import "server-only";
import { randomUUID } from "node:crypto";
import { assertCan, NotFoundError, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { deleteObject, objectKeyFromUrl, publicObjectUrl, putObject, storageConfigured } from "@/lib/storage/r2";
import { MAX_PHOTO_BYTES, sniffImageType } from "./photo-file";

export const MAX_PHOTOS = 12;

function cleanUrl(raw: string): string {
  const value = String(raw ?? "").trim();
  if (value.length > 500) throw new Error("Photo link is too long.");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Enter a valid photo link.");
  }
  if (url.protocol !== "https:") throw new Error("Photo links must start with https://");
  return url.toString();
}

export async function listPhotos(actor: Actor, propertyId: string) {
  assertCan(actor, "property:read");
  return withTenant(actor, (tx) =>
    tx.propertyPhoto.findMany({ where: { propertyId }, orderBy: { position: "asc" }, select: { id: true, url: true, alt: true, position: true } }),
  );
}

const cleanAlt = (alt?: string) => String(alt ?? "").trim().slice(0, 160);

export async function addPhoto(actor: Actor, propertyId: string, input: { url: string; alt?: string }): Promise<{ id: string }> {
  assertCan(actor, "property:write");
  const url = cleanUrl(input.url);
  return withTenant(actor, (tx) => insertPhoto(tx, actor, propertyId, url, cleanAlt(input.alt)));
}

/** A photo file picked on the host's device, stored under the organization and property. */
export async function uploadPhoto(actor: Actor, propertyId: string, input: { bytes: Uint8Array; alt?: string }): Promise<{ id: string }> {
  assertCan(actor, "property:write");
  if (input.bytes.length > MAX_PHOTO_BYTES) throw new Error("That photo is too large. The limit is 4 MB.");
  const type = sniffImageType(input.bytes);
  if (!type) throw new Error("Choose a JPEG, PNG or WebP photo.");
  if (!storageConfigured()) throw new Error("Photo upload is not set up yet. Add a photo link instead.");
  // Checked before storing anything, so a refused upload leaves no file behind.
  await withTenant(actor, (tx) => nextPosition(tx, propertyId));

  const key = `${actor.organizationId}/${propertyId}/${randomUUID()}.${type === "image/jpeg" ? "jpg" : type.slice("image/".length)}`;
  try {
    await putObject(key, input.bytes, type);
  } catch (error) {
    console.error("Photo upload to storage failed", error);
    throw new Error("Could not save the photo. Try again.");
  }
  try {
    return await withTenant(actor, (tx) => insertPhoto(tx, actor, propertyId, publicObjectUrl(key), cleanAlt(input.alt)));
  } catch (error) {
    await discard(key);
    throw error;
  }
}

export async function removePhoto(actor: Actor, photoId: string): Promise<void> {
  assertCan(actor, "property:write");
  const unused = await withTenant(actor, async (tx) => {
    const photo = await tx.propertyPhoto.findUnique({ where: { id: photoId } });
    if (!photo) throw new NotFoundError("Photo");
    await tx.propertyPhoto.delete({ where: { id: photoId } });
    const rest = await tx.propertyPhoto.findMany({ where: { propertyId: photo.propertyId }, orderBy: { position: "asc" }, select: { id: true } });
    await renumber(tx, rest.map((r) => r.id));
    // Only a file uploaded for this property: a pasted link may point at anyone's file.
    const key = objectKeyFromUrl(photo.url);
    if (!key?.startsWith(`${actor.organizationId}/${photo.propertyId}/`)) return null;
    return (await tx.propertyPhoto.count({ where: { url: photo.url } })) === 0 ? key : null;
  });
  if (unused) await discard(unused);
}

/** A file left behind costs a little storage; it must not fail the host's action. */
async function discard(key: string): Promise<void> {
  await deleteObject(key).catch((error) => console.error("Could not delete stored photo", key, error));
}

export async function reorderPhotos(actor: Actor, propertyId: string, orderedIds: string[]): Promise<void> {
  assertCan(actor, "property:write");
  await withTenant(actor, async (tx) => {
    const current = await tx.propertyPhoto.findMany({ where: { propertyId }, select: { id: true } });
    const have = new Set(current.map((c) => c.id));
    if (orderedIds.length !== have.size || new Set(orderedIds).size !== orderedIds.length || !orderedIds.every((id) => have.has(id))) {
      throw new Error("The photo list does not match this property's photos.");
    }
    await renumber(tx, orderedIds);
  });
}

type Tx = Parameters<Parameters<typeof withTenant>[1]>[0];

async function nextPosition(tx: Tx, propertyId: string): Promise<number> {
  const property = await tx.property.findUnique({ where: { id: propertyId }, select: { id: true } });
  if (!property) throw new NotFoundError("Property");
  const last = await tx.propertyPhoto.aggregate({ where: { propertyId }, _max: { position: true }, _count: true });
  if (last._count >= MAX_PHOTOS) throw new Error(`A property can have at most ${MAX_PHOTOS} photos.`);
  return (last._max.position ?? -1) + 1;
}

async function insertPhoto(tx: Tx, actor: Actor, propertyId: string, url: string, alt: string): Promise<{ id: string }> {
  const position = await nextPosition(tx, propertyId);
  return tx.propertyPhoto.create({ data: { organizationId: actor.organizationId, propertyId, url, alt, position }, select: { id: true } });
}

/** Two passes so the unique (property, position) never collides mid-way. */
async function renumber(tx: Tx, ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i++) await tx.propertyPhoto.update({ where: { id: ids[i] }, data: { position: 1000 + i } });
  for (let i = 0; i < ids.length; i++) await tx.propertyPhoto.update({ where: { id: ids[i] }, data: { position: i } });
}
