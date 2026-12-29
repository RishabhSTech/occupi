import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, LayoutGrid } from "lucide-react";
import { FinalCta } from "@/components/marketing/final-cta";
import { FEATURE_SCREENS } from "@/components/marketing/feature-screens";
import { PageHero } from "@/components/marketing/kit";
import { FEATURES } from "@/lib/marketing/features";

export const metadata: Metadata = { title: "Features", description: "What Occupi does: one calendar, bookings from your email, calendar links, your own booking site and walk-in bookings.", alternates: { canonical: "/features" } };

export default function FeaturesPage() {
  return (
    <>
      <PageHero pill="Features" icon={<LayoutGrid aria-hidden className="size-4" />} title="Everything to run your stays," accent="in one place" intro="Five tools that share one calendar.">
        <ul className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {FEATURES.map((f) => (
            <li key={f.slug}>
              <a href={`#${f.slug}`} className="card flex h-full items-center gap-3 p-4 hover:border-direct lg:flex-col lg:text-center">
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-tint text-direct"><f.icon className="size-5" /></span>
                <span className="text-sm font-bold">{f.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </PageHero>
      {FEATURES.map((f, i) => (
        <section key={f.slug} aria-labelledby={f.slug} className={i % 2 ? undefined : "bg-tint"}>
          <div className="wrap grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:gap-16">
            <div className={i % 2 ? "lg:order-2" : undefined}>
              <p className="eyebrow">{f.name}</p>
              <h2 id={f.slug} className="mt-3 scroll-mt-28 text-[2rem] sm:text-[2.75rem]">{f.headline[0]} <span className="accent">{f.headline[1]}</span></h2>
              <p className="mt-4 text-lg text-muted-foreground">{f.summary}</p>
              <ul className="mt-6 flex flex-col gap-2.5">
                {f.details.slice(0, 3).map((d) => (
                  <li key={d.title} className="flex items-center gap-3 font-medium"><span aria-hidden className="grid size-6 place-items-center rounded-full bg-ink text-white"><Check className="size-3.5" /></span>{d.title}</li>
                ))}
              </ul>
              <Link href={`/features/${f.slug}`} className="btn btn-secondary btn-lg mt-7">Learn more <ArrowRight aria-hidden className="size-4" /></Link>
            </div>
            <div className="lift min-w-0 rounded-2xl">{FEATURE_SCREENS[f.slug]}</div>
          </div>
        </section>
      ))}
      <FinalCta />
    </>
  );
}
