"use client";

import { Check, Minus, Plus, Tag } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { FOUNDING_PRICE_PAISE, GST_RATE_PERCENT, PLANS, PRO_PRICE_PAISE } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";
import { SectionTitle } from "./kit";

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

/** Pick how many homes, see what it costs. Every figure comes from the plan config. */
export function Plans({ seatsLeft, heading = true }: { seatsLeft: number | null; heading?: boolean }) {
  const id = useId();
  const free = PLANS.FREE.limits;
  const pro = PLANS.PRO.limits;
  const [homes, setHomes] = useState(free.properties);
  const [noBadge, setNoBadge] = useState(false);
  const isPro = homes > free.properties || noBadge;
  const founding = seatsLeft !== null && seatsLeft > 0;
  const price = isPro ? (founding ? FOUNDING_PRICE_PAISE : PRO_PRICE_PAISE) : 0;
  const set = (n: number) => setHomes(Math.min(pro.properties, Math.max(1, n)));
  const included = isPro
    ? [`Up to ${pro.properties} properties`, `${pro.aiEmailsPerMonth.toLocaleString("en-IN")} booking emails a month`, "No Occupi badge on your site", "GST invoice for every payment"]
    : [`${free.properties} property`, `${free.aiEmailsPerMonth.toLocaleString("en-IN")} booking emails a month`, "Calendar and calendar links", "Your own booking site"];

  return (
    <section id="pricing" aria-label={heading ? undefined : "Plans"} aria-labelledby={heading ? "plans-title" : undefined} className="wrap scroll-mt-24 py-16 sm:py-24">
      {heading && (
        <SectionTitle id="plans-title" eyebrow="Pricing" title="Simple pricing." accent="No commission.">
          Free for your first home. One monthly price when you add more.
        </SectionTitle>
      )}
      <div className={cn("card lift mx-auto grid max-w-5xl overflow-hidden lg:grid-cols-[1.2fr_1fr]", heading && "mt-10")}>
        <div className="bg-tint p-6 sm:p-10">
          <label htmlFor={`${id}-n`} className="text-xs font-bold tracking-widest uppercase">How many homes or rooms?</label>
          <p className="mt-3 flex items-baseline gap-2"><b className="text-5xl tabular-nums">{homes}</b><span className="font-semibold text-muted-foreground">{homes === 1 ? "home" : "homes"}</span></p>
          <div className="mt-3 flex items-center gap-4">
            <input id={`${id}-n`} type="range" min={1} max={pro.properties} value={homes} onChange={(e) => set(Number(e.target.value))} className="h-8 min-w-0 flex-1 accent-direct" />
            <span className="flex items-center gap-1 rounded-full bg-white p-1">
              <button type="button" aria-label="One home fewer" onClick={() => set(homes - 1)} disabled={homes === 1} className="grid size-9 place-items-center rounded-full bg-muted disabled:opacity-40"><Minus className="size-4" aria-hidden /></button>
              <button type="button" aria-label="One home more" onClick={() => set(homes + 1)} disabled={homes === pro.properties} className="grid size-9 place-items-center rounded-full bg-muted disabled:opacity-40"><Plus className="size-4" aria-hidden /></button>
            </span>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">More than {pro.properties}? <Link href="/contact" className="link">Talk to us</Link>.</p>
          <label className="mt-7 flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-white p-4">
            <span><span className="block font-bold">Remove the Occupi badge</span><span className="block text-sm text-muted-foreground">Your booking site carries only your name.</span></span>
            <input type="checkbox" checked={isPro} disabled={homes > free.properties} onChange={(e) => setNoBadge(e.target.checked)} className="size-5 shrink-0 accent-direct" />
          </label>
          <p className="mt-6 text-sm text-muted-foreground">
            Free: {free.properties} property, {free.aiEmailsPerMonth.toLocaleString("en-IN")} booking emails a month. Pro: up to {pro.properties} properties, {pro.aiEmailsPerMonth.toLocaleString("en-IN")} emails a month.
          </p>
        </div>
        <div className="flex flex-col p-6 sm:p-10">
          <p className="inline-flex items-center gap-2 self-start rounded-full border border-[#f1dca0] bg-[#fdf3d3] px-4 py-2 text-xs font-bold text-[#73520a]">
            <Tag className="size-3.5" aria-hidden />
            {seatsLeft === null ? "Founding 100: Limited places" : `Founding 100: ${seatsLeft} of 100 places left`}
          </p>
          <div aria-live="polite">
            <p className="mt-5 text-sm font-semibold text-muted-foreground">{isPro ? "Pro" : "Free"} plan, a month</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <b className="text-6xl tabular-nums">{rupees(price)}</b>
              {isPro && founding && <s className="text-xl text-muted-foreground">{rupees(PRO_PRICE_PAISE)}</s>}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {isPro ? (founding ? `Founding price, locked while you stay. Regular price ${rupees(PRO_PRICE_PAISE)}, excl. GST (${GST_RATE_PERCENT}%).` : `excl. GST (${GST_RATE_PERCENT}%). Founding places: ${rupees(FOUNDING_PRICE_PAISE)}.`) : founding ? `Nothing to pay. Pro is ${rupees(FOUNDING_PRICE_PAISE)} a month for founding members (regular ${rupees(PRO_PRICE_PAISE)}), excl. GST.` : `Nothing to pay. Pro is ${rupees(PRO_PRICE_PAISE)} a month, excl. GST.`}
            </p>
          </div>
          <ul className="mt-6 flex flex-1 flex-col gap-2.5">
            {included.map((t) => <li key={t} className="flex gap-2.5"><Check aria-hidden className="mt-1 size-4 shrink-0 text-direct" />{t}</li>)}
          </ul>
          <Link href="/signin" className="btn btn-cta btn-lg mt-7 w-full">Start free</Link>
          <p className="mt-3 text-center text-xs text-muted-foreground">No card needed. Upgrade from your billing screen.</p>
        </div>
      </div>
    </section>
  );
}
