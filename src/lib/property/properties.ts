import "server-only";
import { Prisma, type Property, type PropertyStatus, type Unit } from "@prisma/client";
import { z } from "zod";
import { assertCan, NotFoundError, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { assertCanGoLive, assertWithinLimit } from "@/lib/billing/limits";
import { validateSlug } from "@/lib/tenancy/slug";
import { highlightRows, thingRows } from "@/lib/listing/data";

const capacity = {
  maxGuests: z.number().int().min(1),
  bedrooms: z.number().int().min(0),
  bathrooms: z.number().int().min(0),
  beds: z.number().int().min(0),
};

const propertyFields = {
  name: z.string().trim().min(1),
  description: z.string(),
  city: z.string().trim().min(1),
  state: z.string().trim().min(1),
  addressLine: z.string(),
  basePrice: z.number().min(0),
  cleaningFee: z.number().min(0),
  tagline: z.string().trim().max(120),
  amenities: z.array(z.string().trim().min(1).max(60)).max(120),
  houseRules: z.string().max(2000),
  cancellationPolicy: z.string().max(2000),
  ...capacity,
};

// What the guest page shows beyond the basics. All optional: the database fills in the blanks.
const listingFields = {
  unavailableAmenities: z.array(z.string().trim().min(1).max(60)).max(120),
  highlights: highlightRows,
  thingsToKnow: thingRows,
  isGuestFavourite: z.boolean(),
  checkInFrom: z.string().trim().max(20),
  checkInTo: z.string().trim().max(20),
  checkOutBy: z.string().trim().max(20),
};

// Defaults apply on create only; a partial update must never reset fields it does not mention.
const createSchema = z.object({
  ...propertyFields,
  description: propertyFields.description.default(""),
  addressLine: propertyFields.addressLine.default(""),
  cleaningFee: propertyFields.cleaningFee.default(0),
  tagline: propertyFields.tagline.default(""),
  amenities: propertyFields.amenities.default([]),
  houseRules: propertyFields.houseRules.default(""),
  cancellationPolicy: propertyFields.cancellationPolicy.default(""),
  slug: z.string().optional(),
}).extend(z.object(listingFields).partial().shape);
const patchSchema = z.object({ ...propertyFields, ...listingFields }).partial();
const unitSchema = z.object({ name: z.string().trim().min(1), ...capacity });

export type CreatePropertyInput = z.input<typeof createSchema>;
export type UpdatePropertyInput = z.input<typeof patchSchema>;
export type AddUnitInput = z.input<typeof unitSchema>;

export type CreatePropertyResult =
  | { ok: true; property: Property }
  | { ok: false; reason: "SLUG_INVALID" | "SLUG_TAKEN" | "INVALID_INPUT" };

function ctx(actor: Actor) {
  return { organizationId: actor.organizationId, userId: actor.userId };
}

export async function createProperty(actor: Actor, input: CreatePropertyInput): Promise<CreatePropertyResult> {
  assertCan(actor, "property:write");
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "INVALID_INPUT" };
  const { slug: wantedSlug, ...fields } = parsed.data;

  const slug = validateSlug(wantedSlug ?? fields.name);
  if (!slug.ok) return { ok: false, reason: "SLUG_INVALID" };

  try {
    const property = await withTenant(ctx(actor), async (tx) => {
      await assertWithinLimit(tx, actor.organizationId, "properties");
      const created = await tx.property.create({
        data: { ...fields, organizationId: actor.organizationId, slug: slug.slug },
      });
      await tx.unit.create({
        data: {
          organizationId: actor.organizationId,
          propertyId: created.id,
          name: "Entire home",
          maxGuests: fields.maxGuests,
          bedrooms: fields.bedrooms,
          bathrooms: fields.bathrooms,
          beds: fields.beds,
        },
      });
      return created;
    });
    return { ok: true, property };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, reason: "SLUG_TAKEN" };
    }
    throw error;
  }
}

export async function listProperties(actor: Actor): Promise<Property[]> {
  assertCan(actor, "property:read");
  return withTenant(ctx(actor), (tx) => tx.property.findMany({ orderBy: { createdAt: "asc" } }));
}

export async function getProperty(actor: Actor, propertyId: string): Promise<Property & { units: Unit[] }> {
  assertCan(actor, "property:read");
  const found = await withTenant(ctx(actor), (tx) =>
    tx.property.findUnique({ where: { id: propertyId }, include: { units: true } }),
  );
  if (!found) throw new NotFoundError("Property");
  return found;
}

export async function updateProperty(actor: Actor, propertyId: string, patch: UpdatePropertyInput): Promise<Property> {
  assertCan(actor, "property:write");
  const parsed = patchSchema.safeParse(patch);
  if (!parsed.success) throw new Error("Invalid property details.");
  return withTenant(ctx(actor), async (tx) => {
    if (!(await tx.property.findUnique({ where: { id: propertyId }, select: { id: true } }))) {
      throw new NotFoundError("Property");
    }
    // A whole-home listing has one unit, which carries the same capacity: keep the two in step.
    const { maxGuests, bedrooms, bathrooms, beds } = parsed.data;
    const units = await tx.unit.findMany({ where: { propertyId }, select: { id: true } });
    if (units.length === 1) await tx.unit.update({ where: { id: units[0].id }, data: { maxGuests, bedrooms, bathrooms, beds } });
    return tx.property.update({ where: { id: propertyId }, data: parsed.data });
  });
}

export async function setPropertyStatus(actor: Actor, propertyId: string, status: PropertyStatus): Promise<Property> {
  assertCan(actor, "property:write");
  return withTenant(ctx(actor), async (tx) => {
    const current = await tx.property.findUnique({ where: { id: propertyId }, select: { id: true, status: true, isSample: true } });
    if (!current) throw new NotFoundError("Property");
    // Restoring an archived property counts against the saved-property cap like a new one.
    if (current.status === "ARCHIVED" && status !== "ARCHIVED" && !current.isSample) await assertWithinLimit(tx, actor.organizationId, "properties");
    // The sample never reaches the public site, so it needs no payment.
    if (status === "ACTIVE" && !current.isSample) await assertCanGoLive(tx, actor.organizationId, propertyId);
    return tx.property.update({ where: { id: propertyId }, data: { status } });
  });
}

export async function addUnit(actor: Actor, propertyId: string, input: AddUnitInput): Promise<Unit> {
  assertCan(actor, "property:write");
  const parsed = unitSchema.safeParse(input);
  if (!parsed.success) throw new Error("Invalid unit details.");
  return withTenant(ctx(actor), async (tx) => {
    if (!(await tx.property.findUnique({ where: { id: propertyId }, select: { id: true } }))) {
      throw new NotFoundError("Property");
    }
    return tx.unit.create({ data: { ...parsed.data, organizationId: actor.organizationId, propertyId } });
  });
}
