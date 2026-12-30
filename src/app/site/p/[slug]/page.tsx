import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Bath, BedDouble, MapPin, Users } from "lucide-react";
import { AmenityList } from "@/components/property/amenity-list";
import { BookingCard } from "@/components/property/booking-card";
import { Gallery } from "@/components/property/gallery";
import { MobileBookingBar } from "@/components/property/mobile-booking-bar";
import { Section } from "@/components/site/section";
import { getSiteBase, getSiteOrg } from "@/lib/site/context";
import { getPublicProperty } from "@/lib/site/public";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { organizationId, branding } = await getSiteOrg();
  const property = await getPublicProperty(organizationId, (await params).slug);
  if (!property) return {};
  return { title: `${property.name} · ${branding.name}`, description: property.tagline || undefined };
}

export default async function PropertyPage({ params }: Props) {
  const { organizationId } = await getSiteOrg();
  const property = await getPublicProperty(organizationId, (await params).slug);
  if (!property) notFound();

  const place = [property.city, property.state].filter(Boolean).join(", ");
  const facts = [
    { icon: Users, label: `${property.maxGuests} ${property.maxGuests === 1 ? "guest" : "guests"}` },
    { icon: BedDouble, label: `${property.bedrooms} ${property.bedrooms === 1 ? "bedroom" : "bedrooms"}, ${property.beds} ${property.beds === 1 ? "bed" : "beds"}` },
    { icon: Bath, label: `${property.bathrooms} ${property.bathrooms === 1 ? "bathroom" : "bathrooms"}` },
  ];
  const rules = property.houseRules.trim();
  const cancellation = property.cancellationPolicy.trim();
  const bookingProps = { propertySlug: property.slug, propertyName: property.name, basePrice: property.fromPrice, maxGuests: property.maxGuests, apiBase: await getSiteBase() };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:pb-16">
      <Gallery images={property.photos} propertyName={property.name} />

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div>
          <h1 className="text-4xl text-foreground sm:text-6xl">{property.name}</h1>
          {place && (
            <p className="mt-3 flex items-center gap-1.5 text-muted-foreground">
              <MapPin className="size-4" />
              {place}
            </p>
          )}
          <ul className="mt-5 grid grid-cols-3 gap-3 text-sm text-foreground">
            {facts.map(({ icon: Icon, label }) => (
              <li key={label} className="flex flex-col items-center gap-2 rounded-2xl bg-muted p-4 text-center font-medium">
                <Icon className="size-7 text-primary" strokeWidth={1.6} aria-hidden />
                {label}
              </li>
            ))}
          </ul>

          {(property.tagline || property.description) && (
            <Section title="Overview">
              {property.tagline && <p className="font-heading mb-3 text-xl text-foreground">{property.tagline}</p>}
              {property.description && <p className="leading-relaxed whitespace-pre-line text-foreground/90">{property.description}</p>}
            </Section>
          )}

          {property.amenities.length > 0 && (
            <Section title="What this place offers">
              <AmenityList amenities={property.amenities} />
            </Section>
          )}

          {place && (
            <Section title="Location">
              <p className="flex items-center gap-2 text-foreground">
                <MapPin className="size-4 text-muted-foreground" />
                {place}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">The exact address is shared once the host confirms your booking.</p>
            </Section>
          )}
        </div>

        <aside className="hidden lg:block">
          <BookingCard {...bookingProps} className="sticky top-24" />
        </aside>
      </div>

      {(rules || cancellation) && (
        <Section title="Things to know">
          <div className="grid gap-x-12 gap-y-9 sm:grid-cols-2">
            {rules && (
              <div>
                <h3 className="text-2xl text-foreground">House rules</h3>
                <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-foreground">{rules}</p>
              </div>
            )}
            {cancellation && (
              <div>
                <h3 className="text-2xl text-foreground">Cancellation policy</h3>
                <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-foreground">{cancellation}</p>
              </div>
            )}
          </div>
        </Section>
      )}

      <MobileBookingBar {...bookingProps} />
    </main>
  );
}
