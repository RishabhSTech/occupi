import "server-only";
import { db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";
import { getEntitlements } from "@/lib/billing/entitlements";
import { lockedPropertyIds } from "@/lib/billing/limits";
import { isReservedSlug, normaliseSlug } from "@/lib/tenancy/slug";

export type PublicBranding = { name: string; tagline: string; brandColor: string; contactPhone: string; contactEmail: string; whatsapp: string; showBadge: boolean };

export type PublicPhoto = { url: string; alt: string };

export type PublicPropertyCard = {
  slug: string; name: string; tagline: string; city: string; state: string;
  maxGuests: number; bedrooms: number; bathrooms: number; fromPrice: number; photos: PublicPhoto[];
};
export type PublicProperty = PublicPropertyCard & {
  id: string; description: string; beds: number; cleaningFee: number;
  amenities: string[]; houseRules: string; cancellationPolicy: string;
};

/**
 * The one anonymous entry point: finds the organization for a public site by slug through a narrow RLS
 * policy (app.public_slug). Null for unknown, reserved or malformed slugs and for any organization
 * that is not ACTIVE, so a suspended site looks exactly like a missing one.
 */
export async function resolvePublicOrg(rawSlug: string): Promise<{ organizationId: string; branding: PublicBranding } | null> {
  const slug = normaliseSlug(rawSlug);
  if (!slug || slug.length < 3 || isReservedSlug(slug)) return null;
  const org = await db.$transaction(async (tx) => {
    await tx.$queryRaw`select set_config('app.public_slug', ${slug}, true)`;
    return tx.organization.findUnique({ where: { slug } });
  });
  if (!org || org.status !== "ACTIVE") return null;
  const { limits } = await getEntitlements(org.id);
  return {
    organizationId: org.id,
    branding: {
      name: org.name, tagline: org.tagline, brandColor: org.brandColor, contactPhone: org.contactPhone,
      contactEmail: org.contactEmail, whatsapp: org.whatsapp, showBadge: !limits.removeBadge,
    },
  };
}

const PHOTOS = { orderBy: { position: "asc" as const }, select: { url: true, alt: true } };
const visible = { status: "ACTIVE", isSample: false } as const;

export async function listPublicProperties(organizationId: string): Promise<PublicPropertyCard[]> {
  return withTenant({ organizationId }, async (tx) => {
    const locked = await lockedPropertyIds(tx, organizationId);
    const rows = await tx.property.findMany({
      where: { ...visible, id: { notIn: [...locked] } },
      orderBy: { createdAt: "asc" },
      select: { slug: true, name: true, tagline: true, city: true, state: true, maxGuests: true, bedrooms: true, bathrooms: true, basePrice: true, photos: PHOTOS },
    });
    return rows.map(({ basePrice, ...r }) => ({ ...r, fromPrice: Number(basePrice) }));
  });
}

export async function getPublicProperty(organizationId: string, propertySlug: string): Promise<PublicProperty | null> {
  return withTenant({ organizationId }, async (tx) => {
    const p = await tx.property.findFirst({
      where: { slug: propertySlug, ...visible },
      select: {
        id: true, slug: true, name: true, tagline: true, description: true, city: true, state: true, maxGuests: true,
        bedrooms: true, bathrooms: true, beds: true, basePrice: true, cleaningFee: true, amenities: true, houseRules: true, cancellationPolicy: true, photos: PHOTOS,
      },
    });
    if (!p || (await lockedPropertyIds(tx, organizationId)).has(p.id)) return null;
    const { basePrice, cleaningFee, ...rest } = p;
    return { ...rest, fromPrice: Number(basePrice), cleaningFee: Number(cleaningFee) };
  });
}
