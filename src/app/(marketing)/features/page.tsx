import type { Metadata } from "next";
import Link from "next/link";
import { FinalCta } from "@/components/marketing/final-cta";
import { FEATURE_SCREENS } from "@/components/marketing/feature-screens";
import { FEATURES } from "@/lib/marketing/features";

export const metadata: Metadata = { title: "Features", description: "What Occupi does: one calendar, bookings from your email, calendar links, your own booking site and walk-in bookings.", alternates: { canonical: "/features" } };

export default function FeaturesPage() {
  return (
    <>
      <div className="bg-mist">
        <div className="wrap py-14 sm:py-20">
          <h1 className="max-w-[16ch] text-4xl sm:text-6xl">Five jobs Occupi does for a host</h1>
          <p className="mt-5 max-w-xl text-lg">Each one is something you do by hand today, on your phone, between guests.</p>
        </div>
      </div>
      <div className="wrap">
        {FEATURES.map((f, i) => (
          <section key={f.slug} aria-labelledby={f.slug} className="grid items-center gap-8 border-b border-border py-14 last:border-0 lg:grid-cols-2 lg:gap-14">
            <div className={i % 2 ? "lg:order-2" : undefined}>
              <h2 id={f.slug} className="text-3xl sm:text-4xl">{f.name}</h2>
              <p className="mt-4 text-lg">{f.intro}</p>
              <Link href={`/features/${f.slug}`} className="btn btn-secondary mt-6">How {f.name.toLowerCase()} works</Link>
            </div>
            <div className="min-w-0">{FEATURE_SCREENS[f.slug]}</div>
          </section>
        ))}
      </div>
      <FinalCta />
    </>
  );
}
