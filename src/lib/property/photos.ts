import "server-only";
import { assertCan, NotFoundError, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";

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

export async function addPhoto(actor: Actor, propertyId: string, input: { url: string; alt?: string }): Promise<{ id: string }> {
  assertCan(actor, "property:write");
  const url = cleanUrl(input.url);
  const alt = String(input.alt ?? "").trim().slice(0, 160);
  return withTenant(actor, async (tx) => {
    const property = await tx.property.findUnique({ where: { id: propertyId }, select: { id: true } });
    if (!property) throw new NotFoundError("Property");
    const last = await tx.propertyPhoto.aggregate({ where: { propertyId }, _max: { position: true }, _count: true });
    if (last._count >= MAX_PHOTOS) throw new Error(`A property can have at most ${MAX_PHOTOS} photos.`);
    const created = await tx.propertyPhoto.create({
      data: { organizationId: actor.organizationId, propertyId, url, alt, position: (last._max.position ?? -1) + 1 },
      select: { id: true },
    });
    return created;
  });
}

export async function removePhoto(actor: Actor, photoId: string): Promise<void> {
  assertCan(actor, "property:write");
  await withTenant(actor, async (tx) => {
    const photo = await tx.propertyPhoto.findUnique({ where: { id: photoId } });
    if (!photo) throw new NotFoundError("Photo");
    await tx.propertyPhoto.delete({ where: { id: photoId } });
    const rest = await tx.propertyPhoto.findMany({ where: { propertyId: photo.propertyId }, orderBy: { position: "asc" }, select: { id: true } });
    await renumber(tx, rest.map((r) => r.id));
  });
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
/** Two passes so the unique (property, position) never collides mid-way. */
async function renumber(tx: Tx, ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i++) await tx.propertyPhoto.update({ where: { id: ids[i] }, data: { position: 1000 + i } });
  for (let i = 0; i < ids.length; i++) await tx.propertyPhoto.update({ where: { id: ids[i] }, data: { position: i } });
}
