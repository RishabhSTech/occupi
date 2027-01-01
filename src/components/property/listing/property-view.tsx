import Link from "next/link";
import { ArrowLeft, Bath, BedDouble, MapPin, Star, Users } from "lucide-react";
import { BookingCard } from "@/components/property/booking-card";
import { Gallery } from "@/components/property/gallery";
import { MobileBookingBar } from "@/components/property/mobile-booking-bar";
import { Section } from "@/components/site/section";
import type { PublicProperty } from "@/lib/site/public";
import { Laurel } from "./laurel";
import { ListingHighlights } from "./listing-highlights";
import { PlaceOffers } from "./place-offers";
import { ReviewsSection } from "./reviews-section";
import { ThingsToKnow } from "./things-to-know";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The guest's page for one home. */
export type Stay = { checkIn: string; checkOut: string; guests: number };

export function PropertyView({ property, apiBase, homeHref, stay }: { property: PublicProperty; apiBase: string; homeHref: string; stay?: Stay | null }) {
  const place = [...new Set([property.city, property.state].filter(Boolean))].join(", ");
  const facts = [
    { icon: Users, label: count(property.maxGuests, "guest", "guests") },
    { icon: BedDouble, label: `${count(property.bedrooms, "bedroom", "bedrooms")} · ${count(property.beds, "bed", "beds")}` },
    { icon: Bath, label: count(property.bathrooms, "bathroom", "bathrooms") },
  ];
  const rating = property.reviewSummary.average;
  const rules = property.houseRules.trim();
  const cancellation = property.cancellationPolicy.trim();
  const booking = { propertySlug: property.slug, propertyName: property.name, basePrice: property.fromPrice, maxGuests: property.maxGuests, apiBase, sample: property.isSample, initialCheckIn: stay?.checkIn, initialCheckOut: stay?.checkOut, initialGuests: stay?.guests };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-28 sm:px-6 lg:pb-16">
      <Link href={homeHref} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        All homes
      </Link>
      <Gallery images={property.photos} propertyName={property.name} />

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-14">
        <div className="min-w-0">
          <header>
            <h1 className="text-5xl leading-tight text-foreground sm:text-6xl">{property.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
              {place && (
                <span className="flex items-center gap-2">
                  <MapPin className="size-4" aria-hidden />
                  {place}
                </span>
              )}
              {rating !== null && (
                <a href="#reviews" className="flex items-center gap-2 text-foreground underline-offset-4 hover:underline">
                  <Star className="size-4 fill-brand-gold text-brand-gold" aria-hidden />
                  <span className="font-medium">{rating.toFixed(2)}</span>
                  <span className="text-muted-foreground">· {count(property.reviewSummary.count, "review", "reviews")}</span>
                </a>
              )}
              {property.showGuestFavourite && (
                <a href="#reviews" className="inline-flex h-7 items-center gap-1 rounded-full border border-border px-3 font-medium text-foreground">
                  <span className="flex h-4 items-center text-brand-azure">
                    <Laurel />
                    <Laurel flipped />
                  </span>
                  Guest favourite
                </a>
              )}
            </div>
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-3 border-y border-border py-4">
              {facts.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2 text-sm text-foreground">
                  <Icon className="size-4 text-brand-mist" aria-hidden />
                  {label}
                </li>
              ))}
            </ul>
          </header>

          {property.highlights.length > 0 && (
            <div className="mt-7">
              <ListingHighlights highlights={property.highlights} />
            </div>
          )}

          {(property.tagline || property.description) && (
            <Section title="Overview">
              {property.tagline && <p className="mb-3 text-base font-medium text-foreground">{property.tagline}</p>}
              {property.description && <p className="leading-relaxed whitespace-pre-line text-foreground/90">{property.description}</p>}
            </Section>
          )}

          {property.amenities.length + property.unavailableAmenities.length > 0 && (
            <Section title="What this place offers">
              <PlaceOffers offered={property.amenities} notIncluded={property.unavailableAmenities} />
            </Section>
          )}

          {place && (
            <Section title="Location">
              <p className="flex items-center gap-2 text-foreground">
                <MapPin className="size-4 text-muted-foreground" aria-hidden />
                {place}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">The exact address is shared once the host confirms your booking.</p>
            </Section>
          )}
        </div>

        <aside className="hidden lg:block">
          <BookingCard {...booking} className="sticky top-24 shadow-[0_32px_64px_-40px_color-mix(in_oklch,var(--primary)_60%,transparent)]" />
        </aside>
      </div>

      {/* Reviews and things to know run the full width: neither fits beside the booking card. */}
      <section id="reviews" className="mt-12 scroll-mt-24 border-t border-border pt-10">
        <h2 className="mb-6 text-3xl text-foreground">Reviews</h2>
        <ReviewsSection summary={property.reviewSummary} reviews={property.reviews} topics={property.reviewTopics} isGuestFavourite={property.showGuestFavourite} />
      </section>

      {(property.thingsToKnow.length > 0 || rules || cancellation) && (
        <Section title="Things to know">
          <ThingsToKnow items={property.thingsToKnow} fallbacks={{ HOUSE_RULES: rules, CANCELLATION: cancellation }} />
        </Section>
      )}

      <MobileBookingBar {...booking} />
    </main>
  );
}
