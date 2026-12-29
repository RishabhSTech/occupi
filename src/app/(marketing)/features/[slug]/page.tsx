import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingSiteDemo } from "@/components/marketing/booking-site-demo";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { FEATURE_EXTRA, FEATURE_SCREENS } from "@/components/marketing/feature-screens";
import { InboxDemo } from "@/components/marketing/inbox-demo";
import { CHANNEL_NAME, ChannelMark, PageHero, SectionTitle, type Channel } from "@/components/marketing/kit";
import { featureBySlug, FEATURES } from "@/lib/marketing/features";
import { TriangleAlert } from "lucide-react";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => FEATURES.map((f) => ({ slug: f.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const feature = featureBySlug((await params).slug);
  return feature ? { title: feature.name, description: feature.intro, alternates: { canonical: `/features/${feature.slug}` } } : {};
}

const SOURCES: Channel[] = ["airbnb", "booking", "agoda", "site", "phone"];
const CARD_PLACES = ["top-0 left-0 -rotate-3", "top-20 right-0 rotate-2", "bottom-24 left-6 rotate-1", "bottom-4 right-6 -rotate-2"];

export default async function FeaturePage({ params }: Props) {
  const feature = featureBySlug((await params).slug);
  if (!feature) notFound();
  return (
    <>
      <PageHero
        pill={feature.name}
        icon={<feature.icon aria-hidden className="size-4" />}
        title={feature.headline[0]}
        accent={feature.headline[1]}
        intro={feature.intro}
        secondary={{ href: `/help/${feature.help.slug}`, label: feature.help.label }}
      >
        {feature.slug === "email-bookings" ? (
          <InboxDemo />
        ) : feature.slug === "booking-website" ? (
          <div className="card lift p-5 sm:p-10">
            <BookingSiteDemo />
          </div>
        ) : (
          <div className="lift mx-auto max-w-4xl rounded-2xl">{FEATURE_SCREENS[feature.slug]}</div>
        )}
      </PageHero>

      <section aria-labelledby="problem" className="bg-tint">
        <div className="wrap grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-2">
          <div>
            <p className="eyebrow">The problem today</p>
            <h2 id="problem" className="mt-3 text-[2rem] sm:text-[2.75rem]">{feature.problem.title}</h2>
            <ul className="mt-8 flex flex-col gap-6">
              {feature.problem.points.map(([title, body], i) => (
                <li key={title} className="flex gap-4">
                  <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-lg font-bold text-direct shadow-sm">{i + 1}</span>
                  <span><span className="block text-lg font-bold">{title}</span><span className="block text-muted-foreground">{body}</span></span>
                </li>
              ))}
            </ul>
          </div>
          <div aria-hidden className="relative mx-auto h-96 w-full max-w-md">
            {feature.problem.cards.map((c, i) => (
              <span key={c} className={`lift absolute max-w-[16rem] rounded-2xl border border-border bg-white px-4 py-3.5 text-sm font-semibold ${CARD_PLACES[i]}`}>{c}</span>
            ))}
            <span className="lift absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-[#c0283c] px-5 py-3 text-sm font-bold whitespace-nowrap text-white"><TriangleAlert className="size-4" /> Something gets missed</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="details" className="wrap py-16 sm:py-24">
        <SectionTitle id="details" eyebrow={feature.name} title="Everything you need" accent="to stay on top" />
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {feature.details.map((d) => (
            <li key={d.title} className="card flex flex-col overflow-hidden">
              <div aria-hidden className="relative grid h-36 place-items-center bg-tint">
                <span className="lift grid size-16 place-items-center rounded-2xl bg-white text-direct"><d.icon className="size-7" /></span>
                <span className="absolute top-4 left-4 h-2.5 w-14 rounded-full bg-sky" />
                <span className="absolute right-5 bottom-5 h-2.5 w-20 rounded-full bg-sky" />
                <span className="absolute top-6 right-6 size-3 rounded-full bg-marigold" />
              </div>
              <div className="p-5">
                <h3 className="text-lg leading-snug">{d.title}</h3>
                <p className="mt-1.5 text-muted-foreground">{d.body}</p>
              </div>
            </li>
          ))}
        </ul>
        {FEATURE_EXTRA[feature.slug] && <div className="lift mx-auto mt-10 max-w-4xl rounded-2xl">{FEATURE_EXTRA[feature.slug]}</div>}
        <h3 className="mt-14 text-center text-lg">Good to know</h3>
        <ul className="mx-auto mt-4 flex max-w-4xl flex-wrap justify-center gap-2.5">
          {feature.limits.map((l) => (
            <li key={l.text} className="flex items-center gap-2.5 rounded-full border border-[#f1dca0] bg-[#fdf3d3] px-4 py-2 text-sm font-semibold"><l.icon aria-hidden className="size-4 shrink-0 text-[#73520a]" />{l.text}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="start" className="bg-tint">
        <div className="wrap py-16 sm:py-20">
          <SectionTitle id="start" title="Get started in" accent="two steps" />
          <ol className="mx-auto mt-10 grid max-w-4xl gap-4 md:grid-cols-2">
            {feature.start.map(([title, body], i) => (
              <li key={title} className="card p-7">
                <span aria-hidden className="grid size-11 place-items-center rounded-full bg-direct text-lg font-bold text-white">{i + 1}</span>
                <h3 className="mt-5 text-xl">{title}</h3>
                <p className="mt-2 text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
          <ul aria-label="Where bookings come from" className="mt-10 flex flex-wrap justify-center gap-2.5">
            {SOURCES.map((c) => (
              <li key={c} className="flex items-center gap-2.5 rounded-full border border-border bg-white py-1.5 pr-4 pl-1.5 text-sm font-semibold"><ChannelMark channel={c} className="size-8 !rounded-full" />{CHANNEL_NAME[c]}</li>
            ))}
          </ul>
        </div>
      </section>

      <Faq questions={feature.questions} title={feature.name} accent="questions" />

      <nav aria-label="Other features" className="wrap pt-16">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.filter((f) => f.slug !== feature.slug).map((f) => (
            <li key={f.slug}>
              <Link href={`/features/${f.slug}`} className="card flex h-full items-center gap-3 p-4 hover:border-direct">
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-tint text-direct"><f.icon className="size-5" /></span>
                <span className="font-bold">{f.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <FinalCta />
    </>
  );
}
