import Link from "next/link";
import { CalendarDays, CheckCheck, Send } from "lucide-react";
import { formatINR } from "@/lib/format";
import { getSiteBase, getSiteOrg } from "@/lib/site/context";
import { listPublicProperties } from "@/lib/site/public";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STEPS = [
  { title: "Pick your dates", line: "See the full price first.", icon: CalendarDays },
  { title: "Send a request", line: "Nothing is charged.", icon: Send },
  { title: "The host confirms", line: "You pay them directly.", icon: CheckCheck },
];

export default async function SiteHome() {
  const { organizationId, branding } = await getSiteOrg();
  const properties = await listPublicProperties(organizationId);
  const base = await getSiteBase();
  const cover = properties.find((p) => p.photos[0])?.photos[0];
  const single = properties.length === 1;
  return (
    <main>
      <section className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover.url} alt={cover.alt || branding.name} referrerPolicy="no-referrer" className="aspect-[4/3] w-full rounded-3xl bg-muted object-cover sm:aspect-[21/9]" />
        )}
        <div className={cn("max-w-3xl", cover ? "pt-8" : "py-10 sm:py-16")}>
          <h1 className="text-5xl text-foreground sm:text-7xl">{branding.name}</h1>
          {branding.tagline && <p className="mt-4 text-xl text-muted-foreground sm:text-2xl">{branding.tagline}</p>}
        </div>
      </section>

      <section aria-labelledby="stays" className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <h2 id="stays" className="text-3xl text-foreground sm:text-4xl">{single ? "Where you will stay" : "Our homes"}</h2>
        {properties.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-muted p-8 text-lg">No homes are listed yet. Please check back soon.</p>
        ) : (
          <ul className={cn("mt-6 grid gap-x-8 gap-y-12", !single && "md:grid-cols-2")}>
            {properties.map((p) => (
              <li key={p.slug}>
                <Link href={`${base}/p/${p.slug}`} className={cn("group block rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50", single && "md:grid md:grid-cols-[1.4fr_1fr] md:items-center md:gap-10")}>
                  <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted">
                    {p.photos[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.photos[0].url} alt={p.photos[0].alt || p.name} loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />
                    ) : (
                      <span className="absolute inset-0 grid place-items-center text-muted-foreground">Photos coming soon</span>
                    )}
                  </div>
                  <div className="pt-4">
                    <h3 className="text-3xl text-foreground group-hover:underline">{p.name}</h3>
                    <p className="mt-1 text-muted-foreground">{[p.city, p.state].filter(Boolean).join(", ")}</p>
                    <p className="mt-1 text-muted-foreground">{p.maxGuests} guests, {p.bedrooms} {p.bedrooms === 1 ? "bedroom" : "bedrooms"}</p>
                    <p className="mt-3 text-foreground">
                      <span className="text-2xl font-bold tabular-nums">{formatINR(p.fromPrice)}</span> a night
                    </p>
                    <span className="btn btn-primary mt-4">Check dates</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {properties.length > 0 && (
        <section aria-labelledby="how" className="border-t border-border">
          <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
            <h2 id="how" className="text-center text-3xl text-foreground">Booking with us</h2>
            <ol className="relative mt-8 grid gap-8 md:grid-cols-3">
              <span aria-hidden className="absolute top-9 right-[17%] left-[17%] hidden border-t-4 border-dotted border-primary/40 md:block" />
              {STEPS.map(({ title, line, icon: Icon }) => (
                <li key={title} className="relative flex flex-col items-center text-center">
                  <span aria-hidden className="grid size-18 place-items-center rounded-full bg-primary text-primary-foreground"><Icon className="size-8" strokeWidth={1.6} /></span>
                  <h3 className="mt-4 text-2xl text-foreground">{title}</h3>
                  <p className="mt-1 text-muted-foreground">{line}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
    </main>
  );
}
