import Link from "next/link";
import { BedDouble, MapPin, Users } from "lucide-react";
import { formatINR } from "@/lib/format";
import { getSiteOrg } from "@/lib/site/context";
import { listPublicProperties } from "@/lib/site/public";

export const dynamic = "force-dynamic";

export default async function SiteHome() {
  const { organizationId, branding } = await getSiteOrg();
  const properties = await listPublicProperties(organizationId);
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-4xl text-foreground sm:text-5xl">{branding.name}</h1>
      {branding.tagline && <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{branding.tagline}</p>}

      {properties.length === 0 ? (
        <p className="mt-12 text-muted-foreground">No stays are listed yet. Please check back soon.</p>
      ) : (
        <ul className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((p) => (
            <li key={p.slug}>
              <Link href={`/p/${p.slug}`} className="group block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-muted">
                  {p.photos[0] && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.photos[0].url} alt={p.photos[0].alt || p.name} loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
                  )}
                </div>
                <div className="pt-3">
                  <h2 className="text-[0.9375rem] leading-snug font-semibold tracking-[-0.011em] text-foreground">{p.name}</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="size-3.5" />
                    {[p.city, p.state].filter(Boolean).join(", ")}
                  </p>
                  <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1.5"><Users className="size-3.5" />{p.maxGuests} guests</span>
                    <span className="flex items-center gap-1.5"><BedDouble className="size-3.5" />{p.bedrooms} {p.bedrooms === 1 ? "bedroom" : "bedrooms"}</span>
                  </p>
                  <p className="mt-2.5 text-sm text-foreground">
                    <span className="text-base font-semibold text-foreground tabular-nums">{formatINR(p.fromPrice)}</span>
                    <span className="text-muted-foreground"> / night</span>
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
