import type { Metadata } from "next";
import { ArrowRight, CalendarDays, Database, Home, House, Info, Lock, UserRound, Users, Wrench } from "lucide-react";
import { FinalCta } from "@/components/marketing/final-cta";
import { PageHero, SectionTitle } from "@/components/marketing/kit";

export const metadata: Metadata = { title: "About", description: "Occupi is software for homestay and villa hosts in India, built from a working homestay business.", alternates: { canonical: "/about" } };

const PROBLEM = [
  ["4", "apps holding your bookings"],
  ["1", "notebook by the phone"],
  ["1", "chat with the only copy of Friday's arrivals"],
];

const TIMELINE = [
  { label: "A homestay in Indore", sub: "Bookings in too many places", icon: Home },
  { label: "Built its own tool", sub: "To run those stays", icon: Wrench },
  { label: "One place for all of it", sub: "Calendar, emails, booking site", icon: CalendarDays },
  { label: "Open to every host", sub: "Free for the first home", icon: Users },
];

const PRINCIPLES = [
  { title: "Your guest is yours", line: "They book and pay you. No commission.", icon: UserRound },
  { title: "We say what it can't do", line: "Calendar links are slow. No online payment yet.", icon: Info },
  { title: "Nothing held hostage", line: "Going back to Free deletes nothing.", icon: Lock },
  { title: "Hosts never see each other", line: "Data is separated inside the database.", icon: Database },
];

export default function AboutPage() {
  return (
    <>
      <PageHero pill="About" icon={<House aria-hidden className="size-4" />} title="Small hosts deserve" accent="big-brand tools" intro="Three homes is a real business. Today it often looks like this:" primary={null}>
        <ul className="mx-auto grid max-w-4xl gap-4 sm:grid-cols-3">
          {PROBLEM.map(([n, label]) => (
            <li key={label} className="card p-7 text-center">
              <span className="block text-6xl font-bold text-direct">{n}</span>
              <span className="mt-2 block font-semibold">{label}</span>
            </li>
          ))}
        </ul>
      </PageHero>
      <section aria-labelledby="story" className="bg-tint">
        <div className="wrap py-16 sm:py-24">
          <SectionTitle id="story" eyebrow="Our story" title="Where Occupi" accent="came from" />
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TIMELINE.map((t, i) => (
              <li key={t.label} className="card relative p-6">
                <span aria-hidden className="grid size-12 place-items-center rounded-xl bg-tint text-direct"><t.icon className="size-6" /></span>
                <p className="mt-5 text-lg leading-snug font-bold">{t.label}</p>
                <p className="mt-1.5 text-muted-foreground">{t.sub}</p>
                {i < TIMELINE.length - 1 && <span aria-hidden className="absolute top-1/2 -right-4 z-10 hidden size-8 place-items-center rounded-full bg-ink text-white lg:grid"><ArrowRight className="size-4" /></span>}
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section aria-labelledby="principles" className="wrap py-16 sm:py-24">
        <SectionTitle id="principles" eyebrow="Our rules" title="What we hold" accent="ourselves to" />
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PRINCIPLES.map((p) => (
            <li key={p.title} className="card p-6">
              <span aria-hidden className="grid size-12 place-items-center rounded-xl bg-tint text-direct"><p.icon className="size-6" /></span>
              <h3 className="mt-5 text-lg leading-snug">{p.title}</h3>
              <p className="mt-1.5 text-muted-foreground">{p.line}</p>
            </li>
          ))}
        </ul>
      </section>
      <FinalCta />
    </>
  );
}
