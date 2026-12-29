import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingSiteDemo } from "@/components/marketing/booking-site-demo";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { FEATURE_EXTRA, FEATURE_SCREENS } from "@/components/marketing/feature-screens";
import { PRIMARY_CTA, SECONDARY_CTA } from "@/components/marketing/cta";
import { FlowStrip, IconDisc, SectionHead } from "@/components/marketing/infographics";
import { InboxDemo } from "@/components/marketing/inbox-demo";
import { featureBySlug, FEATURES } from "@/lib/marketing/features";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => FEATURES.map((f) => ({ slug: f.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const feature = featureBySlug((await params).slug);
  return feature ? { title: feature.name, description: feature.intro, alternates: { canonical: `/features/${feature.slug}` } } : {};
}

export default async function FeaturePage({ params }: Props) {
  const feature = featureBySlug((await params).slug);
  if (!feature) notFound();
  return (
    <>
      <div className="bg-mist">
        <div className="wrap pt-12 pb-14 sm:pt-16">
          <p>
            <Link href="/features" className="link">All features</Link>
          </p>
          <h1 className="mt-4 max-w-[18ch] text-4xl sm:text-6xl">{feature.title}</h1>
          <p className="mt-5 max-w-2xl text-lg sm:text-xl">{feature.intro}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/signin" className={PRIMARY_CTA}>Start free</Link>
            <Link href={`/help/${feature.help.slug}`} className={SECONDARY_CTA}>{feature.help.label}</Link>
          </div>
          <div className="mt-10">
            {feature.slug === "email-bookings" ? (
              <InboxDemo />
            ) : feature.slug === "booking-website" ? (
              <div className="rounded-3xl bg-white p-5 sm:p-10">
                <BookingSiteDemo />
              </div>
            ) : (
              <div className="mx-auto max-w-4xl">{FEATURE_SCREENS[feature.slug]}</div>
            )}
          </div>
        </div>
      </div>

      <section aria-labelledby="flow" className="wrap py-16 sm:py-20">
        <SectionHead id="flow" title="How it moves" />
        <FlowStrip className="mx-auto mt-10 max-w-3xl" label="How it moves" nodes={feature.flow} />
      </section>

      <section aria-labelledby="details" className="bg-mist">
        <div className="wrap py-16 sm:py-20">
          <SectionHead id="details" title="What you get" />
          <ul className="mt-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {feature.details.map((d) => (
              <li key={d.title} className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-white p-5 text-center">
                <IconDisc icon={d.icon} tone="direct" />
                <h3 className="text-lg leading-snug">{d.title}</h3>
                <p className="text-sm text-muted-foreground">{d.body}</p>
              </li>
            ))}
          </ul>
          {FEATURE_EXTRA[feature.slug] && <div className="mx-auto mt-10 max-w-4xl">{FEATURE_EXTRA[feature.slug]}</div>}
        </div>
      </section>

      <section aria-labelledby="limits" className="wrap pt-16">
        <h2 id="limits" className="text-center text-2xl sm:text-3xl">Good to know</h2>
        <ul className="mx-auto mt-6 flex max-w-4xl flex-wrap justify-center gap-3">
          {feature.limits.map((l) => (
            <li key={l.text} className="flex items-center gap-3 rounded-full bg-[#fdf0c9] py-2 pr-5 pl-2">
              <IconDisc icon={l.icon} tone="sun" size="sm" />
              <span className="font-medium">{l.text}</span>
            </li>
          ))}
        </ul>
      </section>

      <Faq questions={feature.questions} title="Questions" />

      <nav aria-label="Other features" className="wrap">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {FEATURES.filter((f) => f.slug !== feature.slug).map((f) => (
            <li key={f.slug}>
              <Link href={`/features/${f.slug}`} className="flex h-full flex-col items-center gap-3 rounded-3xl border border-border p-5 text-center hover:border-primary">
                <IconDisc icon={f.icon} />
                <span className="font-semibold">{f.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <FinalCta />
    </>
  );
}
