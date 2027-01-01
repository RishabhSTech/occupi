import { GuestHomeView } from "@/components/site/guest/home-view";
import type { HomeOffer } from "@/components/site/guest/home-card";
import { testLabelsHidden } from "@/lib/onboarding/demo-labels";
import { publicQuote } from "@/lib/site/availability";
import { getSiteBase, getSiteHomes, getSiteOrg, getSitePreview } from "@/lib/site/context";
import { listHomeReviews, type PublicPropertyCard } from "@/lib/site/public";
import { readStay, type SearchParams, type Stay } from "@/lib/site/stay";

export const dynamic = "force-dynamic";

/** Priced on the server for at most this many homes, so one page view stays cheap. */
const MAX_PRICED = 24;

async function offersFor(organizationId: string, homes: PublicPropertyCard[], stay: Stay | null, samples: boolean) {
  const entries = await Promise.all(
    homes.map(async (home, i): Promise<[string, HomeOffer]> => {
      if (!stay || i >= MAX_PRICED) return [home.slug, { kind: "nightly" }];
      if (stay.guests > home.maxGuests) return [home.slug, { kind: "small" }];
      const quote = await publicQuote(organizationId, home.slug, stay.checkIn, stay.checkOut, stay.guests, new Date(), { samples });
      if (!quote.ok) return [home.slug, { kind: "nightly" }];
      return [home.slug, quote.data.available ? { kind: "stay", total: quote.data.total, nights: quote.data.nightCount } : { kind: "booked" }];
    }),
  );
  return new Map(entries);
}

export default async function SiteHome({ searchParams }: { searchParams?: Promise<SearchParams> } = {}) {
  const { organizationId, branding } = await getSiteOrg();
  const base = await getSiteBase();
  const samples = await getSitePreview();
  const homes = await getSiteHomes();
  const stay = readStay((await searchParams) ?? {});
  const offers = await offersFor(organizationId, homes, stay, samples);
  const reviews = await listHomeReviews(organizationId, homes.map((h) => h.slug));
  const tagSample = samples && !(await testLabelsHidden());
  return <GuestHomeView branding={branding} base={base} homes={homes} offers={offers} stay={stay} reviews={reviews} tagSample={tagSample} />;
}
