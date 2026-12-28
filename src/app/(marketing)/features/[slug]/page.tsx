import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingSiteDemo } from "@/components/marketing/booking-site-demo";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { FEATURE_EXTRA, FEATURE_SCREENS } from "@/components/marketing/feature-screens";
import { PRIMARY_CTA, SECONDARY_CTA } from "@/components/marketing/cta";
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

      <section aria-labelledby="details" className="wrap py-16 sm:py-20">
        <h2 id="details" className="text-3xl sm:text-4xl">What you can do</h2>
        <div className="mt-8 grid gap-x-12 md:grid-cols-2">
          {feature.details.map((d) => (
            <div key={d.title} className="border-t border-border py-6">
              <h3 className="text-xl">{d.title}</h3>
              <p className="mt-2 text-muted-foreground">{d.body}</p>
            </div>
          ))}
        </div>
        {FEATURE_EXTRA[feature.slug] && <div className="mx-auto mt-10 max-w-4xl">{FEATURE_EXTRA[feature.slug]}</div>}
      </section>

      <section aria-labelledby="limits" className="wrap">
        <div className="rounded-3xl bg-[#fdf0c9] p-7 sm:p-10">
          <h2 id="limits" className="text-2xl sm:text-3xl">Good to know before you start</h2>
          <ul className="mt-4 max-w-3xl list-disc space-y-2 pl-5">
            {feature.limits.map((l) => <li key={l}>{l}</li>)}
          </ul>
        </div>
      </section>

      <Faq questions={feature.questions} title="Questions" />

      <nav aria-label="Other features" className="wrap">
        <h2 className="text-2xl">Also in Occupi</h2>
        <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">
          {FEATURES.filter((f) => f.slug !== feature.slug).map((f) => (
            <li key={f.slug} className="border-t border-border">
              <Link href={`/features/${f.slug}`} className="block py-4 hover:text-primary">
                <span className="block font-heading text-lg font-semibold">{f.name}</span>
                <span className="block text-muted-foreground">{f.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <FinalCta />
    </>
  );
}
