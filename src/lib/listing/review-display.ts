import type { ReviewSource, TripType } from "@prisma/client";
import { nightsBetween } from "@/bo/lib/property/reviews";
import { topicsForReview } from "@/bo/lib/property/review-topics";

/**
 * Turns a stored review into what the guest page shows. A guest on record is named by first name
 * only, and nights come from the booking when the review is attached to one.
 */
export type ReviewWithContext = {
  id: string; rating: number; title: string | null; body: string; nightsStayed: number | null; stayedOn: Date | null;
  tripType: TripType | null; source: ReviewSource; response: string | null; topics?: string[] | null;
  authorName: string | null; authorLocation: string | null; createdAt: Date;
  guest: { name: string } | null; reservation: { checkIn: Date; checkOut: Date } | null;
};

export type PublicReview = {
  id: string; name: string; location: string | null; source: ReviewSource; rating: number;
  /** ISO string; the month is what gets shown. */
  stayedOn: string; nights: number | null; tripType: TripType | null;
  /** Backed by a booking on this host's books. */
  isVerifiedStay: boolean;
  title: string | null; body: string; response: string | null; topics: string[];
};

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

export function toPublicReview(review: ReviewWithContext): PublicReview {
  const stayedOn = review.reservation?.checkOut ?? review.stayedOn ?? review.createdAt;
  return {
    id: review.id,
    name: (review.guest ? firstName(review.guest.name) : review.authorName) || "Guest",
    location: review.authorLocation,
    source: review.source,
    rating: review.rating,
    stayedOn: stayedOn.toISOString(),
    nights: review.reservation ? nightsBetween(review.reservation.checkIn, review.reservation.checkOut) : review.nightsStayed,
    tripType: review.tripType,
    isVerifiedStay: review.reservation != null,
    title: review.title,
    body: review.body,
    response: review.response,
    topics: topicsForReview(review),
  };
}
