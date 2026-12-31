"use client";

/* Preview branch only, never merged: the property page and its Listing tab with made-up details. */
import { ListingEditor } from "@/bo/components/admin/listing-editor";
import { PropertyView } from "@/components/property/listing/property-view";
import { summariseReviews } from "@/bo/lib/property/reviews";
import { summariseReviewTopics } from "@/bo/lib/property/review-topics";
import { resolveHighlight } from "@/lib/listing/highlights";
import { resolveThingToKnow, type ThingToKnowGroup } from "@/lib/listing/things-to-know";
import type { PublicProperty } from "@/lib/site/public";

const PHOTO = "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1600&q=70";
const offered = ["Wi-Fi", "Kitchen", "Air conditioning", "Private pool", "Free parking on premises", "Washing machine", "TV", "Power backup", "Hot water", "Garden", "Self check-in", "Cooking basics"];
const notIncluded = ["Lift", "Indoor fireplace"];
const highlights = [{ code: "SELF_CHECK_IN", subtitle: null }, { code: "DIVE_RIGHT_IN", subtitle: null }, { code: "PARK_FOR_FREE", subtitle: null }];
const things: { group: ThingToKnowGroup; code: string; label: string }[] = [
  { group: "HOUSE_RULES", code: "CHECK_IN_AFTER", label: "Check-in after {checkInFrom}" },
  { group: "HOUSE_RULES", code: "CHECKOUT_BEFORE", label: "Checkout before {checkOutBy}" },
  { group: "HOUSE_RULES", code: "NO_PARTIES", label: "No parties or events" },
  { group: "SAFETY_PROPERTY", code: "SMOKE_ALARM", label: "Smoke alarm installed" },
  { group: "SAFETY_PROPERTY", code: "FIRST_AID", label: "First aid kit available" },
  { group: "CANCELLATION", code: "FREE_CANCELLATION_WINDOW", label: "Free cancellation up to 48 hours before check-in" },
];
const review = (id: string, authorName: string, rating: number, source: "AIRBNB" | "BOOKING_COM" | "GOOGLE", body: string) => ({
  id, authorName, rating, source, body, cleanliness: rating, accuracy: 5, checkIn: 5, communication: 5, location: rating, value: 4,
  title: null, topics: [] as string[], nightsStayed: 3, stayedOn: new Date("2026-11-10"), tripType: null, response: null,
  authorLocation: null, createdAt: new Date("2026-11-12"), reservationId: null,
});
const rows = [
  review("1", "Sample Guest Neha", 5, "AIRBNB", "Sample review: the pool was spotless and the host replied quickly."),
  review("2", "Sample Guest Rahul", 5, "BOOKING_COM", "Sample review: comfortable beds, a clean kitchen and a quiet street."),
  review("3", "Sample Guest Asha", 4, "GOOGLE", "Sample review: lovely garden, easy check-in."),
];
const summary = summariseReviews(rows);
const times = { checkInFrom: "2:00 pm", checkInTo: "9:00 pm", checkOutBy: "11:00 am", maxGuests: 4 };

const property: PublicProperty = {
  id: "sample", slug: "sample-villa", name: "Sample Villa", tagline: "An example home with made-up details",
  description: "This page shows how a home would look to guests. Nothing here is real.", city: "Goa", state: "Goa",
  maxGuests: 4, bedrooms: 2, bathrooms: 2, beds: 2, fromPrice: 5000, cleaningFee: 500, photos: [{ url: PHOTO, alt: "Sample villa" }],
  amenities: offered, unavailableAmenities: notIncluded, houseRules: "", cancellationPolicy: "",
  highlights: highlights.map((h) => resolveHighlight(h)!), thingsToKnow: things.map((t) => ({ ...resolveThingToKnow(t, times), group: t.group })),
  reviews: rows.map((r) => ({
    id: r.id, name: r.authorName, location: null, source: r.source, rating: r.rating, stayedOn: r.stayedOn.toISOString(), nights: 3,
    tripType: null, isVerifiedStay: false, title: null, body: r.body, response: null, topics: [],
  })),
  reviewSummary: summary, reviewTopics: summariseReviewTopics(rows), showGuestFavourite: false,
};

export default function DesignPreview({ view }: { view: "guest" | "listing" }) {
  if (view === "listing") {
    return (
      <div className="admin-app min-h-svh">
        <main className="mx-auto max-w-5xl px-4 py-6">
          <h1 className="mb-6 text-2xl font-semibold">Sample Villa: Listing</h1>
          <ListingEditor
            propertyId="sample"
            propertyName="Sample Villa"
            maxGuests={4}
            initial={{ isGuestFavourite: false, ...times, amenities: offered, unavailableAmenities: notIncluded, highlights, thingsToKnow: things, houseRules: "", cancellationPolicy: "" }}
          />
        </main>
      </div>
    );
  }
  return (
    <div className="site-theme min-h-screen">
      <PropertyView property={property} apiBase="/s/sample" homeHref="#" />
    </div>
  );
}
