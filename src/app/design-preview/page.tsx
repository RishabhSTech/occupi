/** PREVIEW BRANCH ONLY, never merge: the guest booking site on made-up data, with no sign-in and no database. */
import { summariseReviews } from "@/bo/lib/property/reviews";
import { PropertyView } from "@/components/property/listing/property-view";
import { GuestFooter } from "@/components/site/guest/footer";
import { GuestHeader } from "@/components/site/guest/header";
import type { HomeOffer } from "@/components/site/guest/home-card";
import { GuestHomeView } from "@/components/site/guest/home-view";
import { brandStyle } from "@/lib/site/context";
import type { HomeReviews, PublicBranding, PublicProperty, PublicPropertyCard } from "@/lib/site/public";

export const dynamic = "force-dynamic";

const img = (id: string) => ({ url: `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=70`, alt: "" });
const branding: PublicBranding = { name: "Hillside Stays", tagline: "Quiet homes for long weekends", brandColor: "#1f6f5c", contactPhone: "+91 00000 00000", contactEmail: "host@example.com", whatsapp: "+91 00000 00000", showBadge: true };

const home = (slug: string, name: string, city: string, state: string, price: number, guests: number, ids: string[], tagline: string): PublicPropertyCard => ({
  slug, name, tagline, city, state, maxGuests: guests, bedrooms: Math.ceil(guests / 2), bathrooms: Math.ceil(guests / 3), fromPrice: price,
  photos: ids.map(img), amenities: ["Wifi", "Kitchen", "Air conditioning", "Free parking"], isSample: false,
});

const HOMES = [
  home("pool-villa", "The Pool Villa", "Goa", "Goa", 9500, 8, ["1613490493576-7fde63acd811", "1600585154340-be6161a56a0c", "1505691938895-1758d7feb511", "1522708323590-d24dbb6b0267"], "A white house with its own pool, ten minutes from the beach."),
  home("cedar-cottage", "Cedar Cottage", "Manali", "Himachal Pradesh", 3200, 3, ["1600596542815-ffad4c1539a9", "1502672260266-1c1ef2d93688"], "A small wooden cottage among the deodars."),
  home("garden-flat", "Garden Flat", "Indore", "Madhya Pradesh", 2800, 4, ["1564013799919-ab600027ffc6", "1560448204-e02f11c3d0e2"], "A ground-floor flat that opens on to a lawn."),
];

const REVIEWS: HomeReviews = {
  average: 4.8, count: 14,
  latest: [
    { id: "1", name: "Asha", location: "", rating: 5, body: "Spotless, quiet and exactly like the photos. The host answered every message quickly.", homeName: "The Pool Villa", homeSlug: "pool-villa" },
    { id: "2", name: "Vikram", location: "", rating: 5, body: "We stayed four nights and did not want to leave. The kitchen had everything.", homeName: "Cedar Cottage", homeSlug: "cedar-cottage" },
    { id: "3", name: "Neha", location: "", rating: 4, body: "Lovely garden and an easy check-in. Parking was a little tight.", homeName: "Garden Flat", homeSlug: "garden-flat" },
  ],
};

const property: PublicProperty = {
  ...HOMES[0], id: "preview", description: "Three bedrooms around a private pool, with a shaded veranda for breakfast.", beds: 5, cleaningFee: 500,
  houseRules: "No parties. Quiet after 10 pm.", cancellationPolicy: "Free cancellation up to 7 days before check-in.",
  unavailableAmenities: [], highlights: [], thingsToKnow: [], reviews: [], reviewSummary: summariseReviews([]), reviewTopics: [], showGuestFavourite: false,
};

export default async function DesignPreview({ searchParams }: { searchParams: Promise<{ screen?: string }> }) {
  const { screen = "home" } = await searchParams;
  const homes = screen === "empty" ? [] : HOMES;
  const stay = screen === "dates" ? { checkIn: "2027-02-12", checkOut: "2027-02-15", guests: 4, nights: 3 } : null;
  const offers = new Map<string, HomeOffer>(
    stay
      ? [["pool-villa", { kind: "stay", total: 29000, nights: 3 }], ["cedar-cottage", { kind: "small" }], ["garden-flat", { kind: "booked" }]]
      : homes.map((h) => [h.slug, { kind: "nightly" }]),
  );
  return (
    <div className="site-theme flex min-h-screen flex-col" style={brandStyle(branding.brandColor)}>
      <GuestHeader name={branding.name} whatsapp={branding.whatsapp} home="/design-preview" />
      <div className="flex-1">
        {screen === "property" ? (
          <PropertyView property={property} apiBase="" homeHref="/design-preview" />
        ) : (
          <GuestHomeView branding={branding} base="" homes={homes} offers={offers} stay={stay} reviews={screen === "empty" ? { average: null, count: 0, latest: [] } : REVIEWS} tagSample={false} />
        )}
      </div>
      <GuestFooter branding={branding} homes={homes} base="" />
    </div>
  );
}
