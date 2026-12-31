import "server-only";
import { db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";
import { getEntitlements } from "@/lib/billing/entitlements";
import { lockedPropertyIds } from "@/lib/billing/limits";
import { isReservedSlug, normaliseSlug } from "@/lib/tenancy/slug";
import { qualifiesAsGuestFavourite, summariseReviews, type ReviewSummary } from "@/bo/lib/property/reviews";
import { summariseReviewTopics, type ReviewTopicCount } from "@/bo/lib/property/review-topics";
import { highlightRows, readRows, thingRows } from "@/lib/listing/data";
import { resolveHighlight, type ResolvedHighlight } from "@/lib/listing/highlights";
import { resolveThingToKnow, type ThingToKnowGroup, type ResolvedThingToKnow } from "@/lib/listing/things-to-know";
import { toPublicReview, type PublicReview } from "@/lib/listing/review-display";

export type PublicBranding = { name: string; tagline: string; brandColor: string; contactPhone: string; contactEmail: string; whatsapp: string; showBadge: boolean };

export type PublicPhoto = { url: string; alt: string };

export type PublicPropertyCard = {
  slug: string; name: string; tagline: string; city: string; state: string;
  maxGuests: number; bedrooms: number; bathrooms: number; fromPrice: number; photos: PublicPhoto[];
};
export type PublicProperty = PublicPropertyCard & {
  id: string; description: string; beds: number; cleaningFee: number;
  amenities: string[]; houseRules: string; cancellationPolicy: string;
  unavailableAmenities: string[];
  highlights: ResolvedHighlight[];
  thingsToKnow: (ResolvedThingToKnow & { group: ThingToKnowGroup })[];
  reviews: PublicReview[];
  reviewSummary: ReviewSummary;
  reviewTopics: ReviewTopicCount[];
  showGuestFavourite: boolean;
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
        unavailableAmenities: true, highlights: true, thingsToKnow: true, checkInFrom: true, checkInTo: true, checkOutBy: true, isGuestFavourite: true,
      },
    });
    if (!p || (await lockedPropertyIds(tx, organizationId)).has(p.id)) return null;

    // Only published reviews ever leave the back office.
    const rows = await tx.review.findMany({
      where: { propertyId: p.id, status: "PUBLISHED" },
      select: {
        id: true, rating: true, cleanliness: true, accuracy: true, checkIn: true, communication: true, location: true, value: true,
        title: true, body: true, topics: true, nightsStayed: true, stayedOn: true, tripType: true, source: true, response: true,
        authorName: true, authorLocation: true, createdAt: true, reservationId: true,
      },
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      take: 200,
    });
    const reviewSummary = summariseReviews(rows);
    const context = {
      locationFiveStarPercent: reviewSummary.fiveStarShare.location,
      checkInFiveStarPercent: reviewSummary.fiveStarShare.checkIn,
      communicationFiveStarPercent: reviewSummary.fiveStarShare.communication,
      cleanlinessAverage: reviewSummary.categories.find((c) => c.key === "cleanliness")?.average ?? null,
      cancellationPolicy: p.cancellationPolicy.trim() || null,
    };

    const { basePrice, cleaningFee, highlights, thingsToKnow, checkInFrom, checkInTo, checkOutBy, isGuestFavourite, ...rest } = p;
    const times = { checkInFrom, checkInTo, checkOutBy, maxGuests: p.maxGuests };
    return {
      ...rest,
      fromPrice: Number(basePrice),
      cleaningFee: Number(cleaningFee),
      highlights: readRows(highlightRows, highlights).map((row) => resolveHighlight(row, context)).filter((h) => h !== null),
      thingsToKnow: readRows(thingRows, thingsToKnow).map((row) => ({ ...resolveThingToKnow(row, times), group: row.group })),
      reviews: rows.map(toPublicReview),
      reviewSummary,
      reviewTopics: summariseReviewTopics(rows),
      showGuestFavourite: isGuestFavourite && qualifiesAsGuestFavourite(reviewSummary),
    };
  });
}
