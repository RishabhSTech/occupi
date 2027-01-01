import Link from "next/link";
import { formatINR } from "@/lib/format";
import type { PublicPropertyCard } from "@/lib/site/public";
import { cn } from "@/lib/utils";

/** What a home costs: its nightly price, or the answer for the dates the guest chose. */
export type HomeOffer = { kind: "nightly" } | { kind: "stay"; total: number; nights: number } | { kind: "booked" } | { kind: "small" };

export const placeOf = (home: PublicPropertyCard) => [...new Set([home.city, home.state].filter(Boolean))].join(", ");

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const sizeOf = (home: PublicPropertyCard) => [plural(home.maxGuests, "guest"), plural(home.bedrooms, "bedroom"), plural(home.bathrooms, "bathroom")].join(", ");

function Price({ home, offer }: { home: PublicPropertyCard; offer: HomeOffer }) {
  if (offer.kind === "booked") return <p className="text-base font-medium text-muted-foreground">Booked on these dates</p>;
  if (offer.kind === "small") return <p className="text-base font-medium text-muted-foreground">Sleeps up to {home.maxGuests}</p>;
  return (
    <p className="text-sm text-muted-foreground">
      <span className="font-display mr-2 text-xl text-foreground tabular-nums">{formatINR(offer.kind === "stay" ? offer.total : home.fromPrice)}</span>
      {offer.kind === "stay" ? `total for ${plural(offer.nights, "night")}` : "a night"}
    </p>
  );
}

function Photo({ home, eager, className }: { home: PublicPropertyCard; eager?: boolean; className: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-3xl bg-muted", className)}>
      {home.photos[0] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={home.photos[0].url} alt={home.photos[0].alt || home.name} loading={eager ? "eager" : "lazy"} referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none" />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">Photos coming soon</span>
      )}
    </div>
  );
}

type Props = { home: PublicPropertyCard; offer: HomeOffer; href: string; tagSample: boolean };

const Sample = () => <span className="ml-2 inline-block rounded-full bg-secondary px-2 py-1 align-middle font-sans text-sm text-muted-foreground">Sample</span>;

/** The first home: a wide photograph with a pane of glass resting on it. */
export function FeaturedHome({ home, offer, href, tagSample }: Props) {
  return (
    <article className="group relative">
      <Link href={href} tabIndex={-1} aria-hidden className="block">
        <Photo home={home} eager className="aspect-[4/3] lg:aspect-[2/1]" />
      </Link>
      <div className="glass-strong relative mx-4 -mt-16 rounded-2xl p-6 lg:absolute lg:right-8 lg:bottom-8 lg:mx-0 lg:mt-0 lg:w-[26rem] lg:p-8">
        <h3 className="text-xl text-foreground">
          <Link href={href} className="rounded outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">{home.name}</Link>
          {tagSample && home.isSample && <Sample />}
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">{placeOf(home)}</p>
        <p className="mt-4 text-base text-foreground">{sizeOf(home)}</p>
        {home.tagline && <p className="mt-2 text-sm text-muted-foreground">{home.tagline}</p>}
        {home.amenities.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2">
            {home.amenities.slice(0, 4).map((a) => (
              <li key={a} className="rounded-full bg-secondary px-4 py-1 text-sm text-secondary-foreground">{a}</li>
            ))}
          </ul>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <Price home={home} offer={offer} />
          <Link href={href} className="btn btn-primary">{offer.kind === "stay" ? "Request these dates" : "See this home"}</Link>
        </div>
      </div>
    </article>
  );
}

export function HomeCard({ home, offer, href, tagSample }: Props) {
  return (
    <Link href={href} className="group block rounded-3xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <Photo home={home} className="aspect-[4/3]" />
      <div className="px-2 pt-4">
        <h3 className="text-xl text-foreground group-hover:underline">
          {home.name}
          {tagSample && home.isSample && <Sample />}
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">{placeOf(home)}</p>
        <p className="text-sm text-muted-foreground">{sizeOf(home)}</p>
        <div className="mt-4">
          <Price home={home} offer={offer} />
        </div>
      </div>
    </Link>
  );
}
