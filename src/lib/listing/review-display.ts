import type { ReviewSource, TripType } from "@prisma/client";
import { topicsForReview } from "@/bo/lib/property/review-topics";

/**
 * Turns a stored review into what the guest page shows. Only the review's own columns are used:
 * public code never reads guest or booking records.
 */
export type ReviewWithContext = {
  id: string; rating: number; title: string | null; body: string; nightsStayed: number | null; stayedOn: Date | null;
  tripType: TripType | null; source: ReviewSource; response: string | null; topics?: string[] | null;
  authorName: string | null; authorLocation: string | null; createdAt: Date; reservationId: string | null;
};

export type PublicReview = {
  id: string; name: string; location: string | null; source: ReviewSource; rating: number;
  /** ISO string; the month is what gets shown. */
  stayedOn: string; nights: number | null; tripType: TripType | null;
  /** Backed by a booking on this host's books. */
  isVerifiedStay: boolean;
  title: string | null; body: string; response: string | null; topics: string[];
};

export function toPublicReview(review: ReviewWithContext): PublicReview {
  const stayedOn = review.stayedOn ?? review.createdAt;
  return {
    id: review.id,
    name: review.authorName || "Guest",
    location: review.authorLocation,
    source: review.source,
    rating: review.rating,
    stayedOn: stayedOn.toISOString(),
    nights: review.nightsStayed,
    tripType: review.tripType,
    isVerifiedStay: review.reservationId != null,
    title: review.title,
    body: review.body,
    response: review.response,
    topics: topicsForReview(review),
  };
}
