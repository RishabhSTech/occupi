import Link from "next/link";
import { Star } from "lucide-react";
import { contactLinks } from "@/components/site/guest/contact";
import { FeaturedHome, HomeCard, type HomeOffer } from "@/components/site/guest/home-card";
import { StaySearch } from "@/components/site/guest/stay-search";
import { formatDateShort, formatINR } from "@/lib/format";
import { testLabelsHidden } from "@/lib/onboarding/demo-labels";
import { publicQuote } from "@/lib/site/availability";
import { getSiteBase, getSiteHomes, getSiteOrg, getSitePreview } from "@/lib/site/context";
import { listHomeReviews, type PublicPropertyCard } from "@/lib/site/public";
import { readStay, stayQuery, type SearchParams, type Stay } from "@/lib/site/stay";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STEPS = [
  { title: "Pick your dates", line: "See which homes are free and the full price for your nights." },
  { title: "Send a request", line: "Leave your name and phone number. Nothing is charged." },
  { title: "The host confirms", line: "They contact you, and you pay them directly." },
];

const QUESTIONS = [
  { q: "Am I charged when I send a request?", a: "No. A request only asks the host to hold your dates. You pay the host directly once they confirm." },
  { q: "Do I need an account?", a: "No. Your name and a phone number are enough." },
  { q: "When do I get the exact address?", a: "After the host confirms your booking. Until then you see the town or city." },
  { q: "Can I cancel?", a: "Each home has its own cancellation terms. Read them on the home's page, under Things to know, or ask the host before you book." },
];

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

const listCities = (homes: PublicPropertyCard[]) => {
  const cities = [...new Set(homes.map((h) => h.city).filter(Boolean))];
  if (cities.length > 3) return `${cities.length} cities`;
  return cities.length > 1 ? `${cities.slice(0, -1).join(", ")} and ${cities.at(-1)}` : (cities[0] ?? "");
};

export default async function SiteHome({ searchParams }: { searchParams?: Promise<SearchParams> } = {}) {
  const { organizationId, branding } = await getSiteOrg();
  const base = await getSiteBase();
  const home = base || "/";
  const samples = await getSitePreview();
  const homes = await getSiteHomes();
  const stay = readStay((await searchParams) ?? {});
  const offers = await offersFor(organizationId, homes, stay, samples);
  const reviews = await listHomeReviews(organizationId, homes.map((h) => h.slug));
  const tagSample = samples && !(await testLabelsHidden());

  // Free homes first once dates are chosen.
  const free = (h: PublicPropertyCard) => (offers.get(h.slug)?.kind === "stay" ? 0 : 1);
  const ordered = stay ? [...homes].sort((a, b) => free(a) - free(b)) : homes;
  const freeCount = homes.filter((h) => offers.get(h.slug)?.kind === "stay").length;

  const cover = homes.find((h) => h.photos[0])?.photos[0];
  const where = listCities(homes);
  const single = homes.length === 1;
  const intro = single
    ? `${homes[0].name}${where ? ` in ${where}` : ""}, booked directly with the host.`
    : homes.length > 1
      ? `${homes.length} homes${where ? ` in ${where}` : ""}, booked directly with the host.`
      : "Homes are being added. Message the host to ask about your dates.";
  const inside = homes
    .flatMap((h) => h.photos.filter((p) => p.url !== cover?.url).slice(0, 5).map((photo) => ({ photo, home: h })))
    .slice(0, 5);
  const contacts = contactLinks(branding);
  const linkTo = (h: PublicPropertyCard) => `${base}/p/${h.slug}${stayQuery(stay)}`;
  const card = (h: PublicPropertyCard) => ({ home: h, offer: offers.get(h.slug)!, href: linkTo(h), tagSample });

  const facts = homes.length
    ? [
        { value: formatINR(Math.min(...homes.map((h) => h.fromPrice))), label: "lowest nightly price" },
        { value: String(Math.max(...homes.map((h) => h.maxGuests))), label: single ? "guests can stay" : "guests in the largest home" },
        ...(reviews.average !== null ? [{ value: reviews.average.toFixed(1), label: `average from ${reviews.count} ${reviews.count === 1 ? "review" : "reviews"}` }] : []),
        { value: formatINR(0), label: "charged when you send a request" },
      ]
    : [];

  return (
    <main>
      <section className={cn("relative -mt-20 flex flex-col justify-end", cover ? "min-h-[min(48rem,92svh)]" : "deep min-h-[32rem]")}>
        {cover && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover.url} alt={cover.alt || branding.name} referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />
            <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(8_12_18_/_0.86),rgb(8_12_18_/_0.45)_45%,rgb(8_12_18_/_0.2))]" />
          </>
        )}
        <div className="relative mx-auto w-full max-w-6xl px-4 pt-32 pb-8 text-white sm:px-6 sm:pb-16">
          <h1 className="max-w-[18ch] text-5xl break-words sm:text-6xl">{branding.tagline || branding.name}</h1>
          <p className="mt-4 max-w-xl text-base text-white/90">{intro}</p>
          {homes.length > 0 ? (
            <StaySearch action={`${home}#homes`} maxGuests={Math.max(...homes.map((h) => h.maxGuests))} {...(stay ?? {})} />
          ) : (
            contacts.length > 0 && (
              <div className="mt-8 flex flex-wrap gap-2">
                {contacts.map((c, i) => (
                  <a key={c.href} href={c.href} rel={c.external ? "noopener noreferrer" : undefined} className={cn("btn btn-lg", i === 0 ? "btn-primary" : "btn-secondary")}>{c.label}</a>
                ))}
              </div>
            )
          )}
        </div>
      </section>

      {facts.length > 0 && (
        <dl className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-x-4 gap-y-8 px-4 py-12 sm:px-6 lg:flex lg:justify-between">
          {facts.map((f) => (
            <div key={f.label} className="flex flex-col">
              <dt className="order-2 text-sm text-muted-foreground">{f.label}</dt>
              <dd className="font-display text-xl text-foreground tabular-nums">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {homes.length > 0 && (
        <section id="homes" aria-labelledby="homes-title" className="ambient scroll-mt-24">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
            <h2 id="homes-title" className="text-xl text-foreground">
              {stay
                ? `${freeCount === 0 ? "No home is free" : `${freeCount} of ${homes.length} ${single ? "home is" : "homes are"} free`} from ${formatDateShort(stay.checkIn)} to ${formatDateShort(stay.checkOut)}`
                : single ? "Where you will stay" : "Choose your home"}
            </h2>
            {stay && (
              <p className="mt-2 text-sm text-muted-foreground">
                For {stay.guests} {stay.guests === 1 ? "guest" : "guests"}. <Link href={`${home}#homes`} className="link">Clear dates</Link>
              </p>
            )}
            <div className="mt-8">
              {homes.length === 2 ? (
                <ul className="grid gap-x-8 gap-y-12 md:grid-cols-2">
                  {ordered.map((h) => (
                    <li key={h.slug}><HomeCard {...card(h)} /></li>
                  ))}
                </ul>
              ) : (
                <>
                  <FeaturedHome {...card(ordered[0])} />
                  {ordered.length > 1 && (
                    <ul className="mt-12 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                      {ordered.slice(1).map((h) => (
                        <li key={h.slug}><HomeCard {...card(h)} /></li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {inside.length >= 3 && (
        <section aria-labelledby="inside" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
          <h2 id="inside" className="text-xl text-foreground">Look inside</h2>
          <ul className={cn("mt-8 grid auto-rows-[10rem] grid-cols-2 gap-2 sm:auto-rows-[14rem]", inside.length >= 4 ? "md:grid-cols-4" : "md:grid-cols-3")}>
            {inside.map(({ photo, home: h }, i) => (
              <li key={photo.url} className={cn(i === 0 && inside.length !== 4 && "col-span-2", i === 0 && inside.length === 5 && "row-span-2")}>
                <Link href={linkTo(h)} className="group block size-full overflow-hidden rounded-2xl bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt={photo.alt || h.name} loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04] motion-reduce:transition-none" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {reviews.latest.length > 0 && (
        <section aria-labelledby="reviews" className="bg-muted">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
            <h2 id="reviews" className="text-xl text-foreground">What guests said</h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {reviews.latest.map((r) => (
                <li key={r.id} className="flex flex-col rounded-2xl border border-border bg-card p-6">
                  <p className="flex gap-1" role="img" aria-label={`${r.rating} out of 5`}>
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star key={i} aria-hidden className={cn("size-4", i < Math.round(r.rating) ? "fill-brand-gold text-brand-gold" : "text-input")} />
                    ))}
                  </p>
                  <blockquote className="mt-4 line-clamp-6 text-base text-foreground">{r.body}</blockquote>
                  <p className="mt-auto pt-6 text-sm text-muted-foreground">
                    <span className="block font-medium text-foreground">{r.name}</span>
                    <Link href={`${base}/p/${r.homeSlug}#reviews`} className="hover:underline">{r.homeName}</Link>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section id="booking" aria-labelledby="booking-title" className="scroll-mt-24">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
          <h2 id="booking-title" className="text-xl text-foreground">How booking works</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="border-t-2 border-primary pt-6">
                <span aria-hidden className="font-display text-5xl text-primary">{i + 1}</span>
                <h3 className="mt-4 text-xl text-foreground">{step.title}</h3>
                <p className="mt-2 text-base text-muted-foreground">{step.line}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="questions" aria-labelledby="questions-title" className="ambient scroll-mt-24">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.6fr]">
          <h2 id="questions-title" className="text-xl text-foreground">Before you book</h2>
          <div className="space-y-2">
            {QUESTIONS.map((item) => (
              <details key={item.q} className="glass group rounded-2xl">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-6 text-base font-medium text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span aria-hidden className="text-xl leading-none text-primary group-open:rotate-45">+</span>
                </summary>
                <p className="px-6 pb-6 text-base text-muted-foreground">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {contacts.length > 0 && homes.length > 0 && (
        <section aria-labelledby="ask" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
          <div className="deep rounded-3xl px-6 py-12 sm:px-12">
            <h2 id="ask" className="max-w-[24ch] text-xl">Something to ask before you book?</h2>
            <p className="mt-2 text-base text-white/75">Talk to {branding.name} directly.</p>
            <div className="mt-8 flex flex-wrap gap-2">
              {contacts.map((c, i) => (
                <a key={c.href} href={c.href} rel={c.external ? "noopener noreferrer" : undefined} className={cn("btn btn-lg max-w-full", i === 0 ? "bg-white text-foreground hover:bg-white/90" : "border-white/30 text-white hover:bg-white/10")}>
                  <span className="truncate">{c.label}</span>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
