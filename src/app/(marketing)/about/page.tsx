import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Database, Home, Info, Lock, UserRound, Users, Wrench } from "lucide-react";
import { FinalCta } from "@/components/marketing/final-cta";
import { FlowStrip, IconDisc, SectionHead } from "@/components/marketing/infographics";

export const metadata: Metadata = { title: "About", description: "Occupi is software for homestay and villa hosts in India, built from a working homestay business.", alternates: { canonical: "/about" } };

const PROBLEM = [
  ["4", "apps holding your bookings"],
  ["1", "notebook by the phone"],
  ["1", "chat with the only copy of Friday's arrivals"],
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
      <div className="bg-mist">
        <div className="wrap py-14 text-center sm:py-20">
          <h1 className="mx-auto max-w-[18ch] text-4xl sm:text-6xl">Small hosts deserve big-brand tools</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg">Three homes is a real business. Today it often looks like this:</p>
          <ul className="mx-auto mt-10 grid max-w-3xl gap-3 sm:grid-cols-3">
            {PROBLEM.map(([n, label]) => (
              <li key={label} className="rounded-3xl border border-border bg-white p-6">
                <span className="block font-heading text-6xl font-bold text-primary">{n}</span>
                <span className="mt-1 block font-medium">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <section aria-labelledby="story" className="wrap py-16 sm:py-20">
        <SectionHead id="story" title="Where Occupi came from" />
        <FlowStrip
          className="mx-auto mt-10 max-w-4xl"
          label="Where Occupi came from"
          nodes={[
            { label: "A homestay in Indore", sub: "Bookings in too many places", icon: Home, tone: "sun" },
            { label: "Built its own tool", sub: "To run those stays", icon: Wrench, tone: "direct" },
            { label: "One place for all of it", sub: "Calendar, emails, booking site", icon: CalendarDays, tone: "airbnb" },
            { label: "Open to every host", sub: "Free for the first home", icon: Users, tone: "deep" },
          ]}
        />
      </section>
      <section aria-labelledby="principles" className="bg-mist">
        <div className="wrap py-16 sm:py-20">
          <SectionHead id="principles" title="What we hold ourselves to" />
          <ul className="mt-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {PRINCIPLES.map((p) => (
              <li key={p.title} className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-white p-5 text-center">
                <IconDisc icon={p.icon} tone="direct" size="lg" />
                <h3 className="text-lg leading-snug">{p.title}</h3>
                <p className="text-sm text-muted-foreground">{p.line}</p>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-center text-lg">Want to see it first? <Link href="/contact" className="link">Talk to us</Link>.</p>
        </div>
      </section>
      <FinalCta />
    </>
  );
}
