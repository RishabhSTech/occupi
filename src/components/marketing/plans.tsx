"use client";

import { Check, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { GST_RATE_PERCENT, MAX_SAVED_PROPERTIES, PAID_EMAILS, rupees, type Tier, TIERS, withGst } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";
import { SectionTitle } from "./kit";

const CARDS: { tier: Tier; intro: string; lead: string; included: string[] }[] = [
  {
    tier: "DIRECT",
    intro: "Take bookings on your own site and keep the calendar and the books straight.",
    lead: "What you get",
    included: [
      "Calendar and two-way calendar links",
      "Your own booking site, with only your name on it",
      "Guest emails and web check-in",
      "Your own price rules",
      "Earnings, expenses and a monthly owner statement",
      "GST invoice for every payment",
    ],
  },
  {
    tier: "PRO",
    intro: "Let your booking emails and your prices do some of the work.",
    lead: "Everything in Direct, plus",
    included: [
      "Booking inbox: Airbnb, Booking.com and Agoda emails land on your calendar",
      `AI reads them for you, up to ${PAID_EMAILS.toLocaleString("en-IN")} a month`,
      "Suggested prices for free nights, with the reason",
    ],
  },
];

/** Pick how many properties go live, see what each plan costs. Every figure comes from the plan config. */
export function Plans({ heading = true }: { heading?: boolean }) {
  const id = useId();
  const [count, setCount] = useState(1);
  const set = (n: number) => setCount(Math.min(MAX_SAVED_PROPERTIES, Math.max(1, n)));

  return (
    <section id="pricing" aria-label={heading ? undefined : "Price"} aria-labelledby={heading ? "plans-title" : undefined} className="wrap scroll-mt-24 py-16 sm:py-24">
      {heading && (
        <SectionTitle id="plans-title" eyebrow="Pricing" title="Two plans." accent="No commission.">
          Your first property is free for its first month on either plan. After that, one monthly price for each live property.
        </SectionTitle>
      )}
      <div className={cn("mx-auto max-w-5xl", heading && "mt-10")}>
        <div className="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:gap-8">
          <label htmlFor={`${id}-n`} className="text-xs font-bold tracking-widest uppercase">How many properties will be live?</label>
          <p className="flex items-baseline gap-2"><b className="text-4xl tabular-nums">{count}</b><span className="font-semibold text-muted-foreground">{count === 1 ? "property" : "properties"}</span></p>
          <div className="flex flex-1 items-center gap-4">
            <input id={`${id}-n`} type="range" min={1} max={MAX_SAVED_PROPERTIES} value={count} onChange={(e) => set(Number(e.target.value))} className="h-8 min-w-0 flex-1 accent-direct" />
            <span className="flex items-center gap-1 rounded-full bg-tint p-1">
              <button type="button" aria-label="One property fewer" onClick={() => set(count - 1)} disabled={count === 1} className="grid size-9 place-items-center rounded-full bg-white disabled:opacity-40"><Minus className="size-4" aria-hidden /></button>
              <button type="button" aria-label="One property more" onClick={() => set(count + 1)} disabled={count === MAX_SAVED_PROPERTIES} className="grid size-9 place-items-center rounded-full bg-white disabled:opacity-40"><Plus className="size-4" aria-hidden /></button>
            </span>
          </div>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {CARDS.map(({ tier, intro, lead, included }) => {
            const { name, pricePaise } = TIERS[tier];
            const total = pricePaise * count;
            return (
              <article key={tier} aria-label={name} className={cn("card lift flex flex-col p-6 sm:p-10", tier === "PRO" && "!border-2 !border-direct")}>
                <h3 className="text-3xl">{name}</h3>
                <p className="mt-2 text-muted-foreground">{intro}</p>
                <div aria-live="polite">
                  <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
                    <b className="text-6xl tabular-nums">{rupees(pricePaise)}</b>
                    <span className="font-semibold text-muted-foreground">+ GST</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">for each live property, a month</p>
                  <p className="mt-4 rounded-2xl bg-tint px-4 py-3 text-sm tabular-nums">
                    {count === 1 ? "1 property" : `${count} properties`}: <b>{rupees(withGst(total))} a month</b> with {GST_RATE_PERCENT}% GST
                  </p>
                </div>
                <p className="mt-6 text-sm font-bold">{lead}</p>
                <ul className="mt-3 flex flex-1 flex-col gap-2.5">
                  {included.map((t) => <li key={t} className="flex gap-2.5"><Check aria-hidden className="mt-1 size-4 shrink-0 text-direct" />{t}</li>)}
                </ul>
                <Link href={`/signin?plan=${tier.toLowerCase()}`} className={cn("btn btn-lg mt-7 w-full", tier === "PRO" ? "btn-cta" : "btn-secondary")}>Get {name}</Link>
              </article>
            );
          })}
        </div>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          First property free for 1 month, from the day it goes live. More than {MAX_SAVED_PROPERTIES}? <Link href="/contact" className="link">Talk to us</Link>.
        </p>
      </div>
    </section>
  );
}
