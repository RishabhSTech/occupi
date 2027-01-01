"use client";

import { Check, Minus, Plus, Tag } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { FOUNDING_PRICE_PAISE, GST_RATE_PERCENT, PLANS, PRO_PRICE_PAISE, rupees, withGst } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";
import { SectionTitle } from "./kit";

/** Pick how many properties go live, see what it costs. Every figure comes from the plan config. */
export function Plans({ seatsLeft, heading = true }: { seatsLeft: number | null; heading?: boolean }) {
  const id = useId();
  const paid = PLANS.PRO.limits;
  const [count, setCount] = useState(1);
  const founding = seatsLeft !== null && seatsLeft > 0;
  const each = founding ? FOUNDING_PRICE_PAISE : PRO_PRICE_PAISE;
  const total = each * count;
  const set = (n: number) => setCount(Math.min(paid.properties, Math.max(1, n)));
  const included = [
    "Calendar and two-way calendar links",
    "Your own booking site, with only your name on it",
    `${paid.aiEmailsPerMonth.toLocaleString("en-IN")} booking emails read a month`,
    "GST invoice for every payment",
  ];

  return (
    <section id="pricing" aria-label={heading ? undefined : "Price"} aria-labelledby={heading ? "plans-title" : undefined} className="wrap scroll-mt-24 py-16 sm:py-24">
      {heading && (
        <SectionTitle id="plans-title" eyebrow="Pricing" title="Simple pricing." accent="No commission.">
          Your first property is free for its first month. After that, one monthly price for each live property.
        </SectionTitle>
      )}
      <div className={cn("card lift mx-auto grid max-w-5xl overflow-hidden lg:grid-cols-[1.2fr_1fr]", heading && "mt-10")}>
        <div className="bg-tint p-6 sm:p-10">
          <label htmlFor={`${id}-n`} className="text-xs font-bold tracking-widest uppercase">How many properties will be live?</label>
          <p className="mt-3 flex items-baseline gap-2"><b className="text-5xl tabular-nums">{count}</b><span className="font-semibold text-muted-foreground">{count === 1 ? "property" : "properties"}</span></p>
          <div className="mt-3 flex items-center gap-4">
            <input id={`${id}-n`} type="range" min={1} max={paid.properties} value={count} onChange={(e) => set(Number(e.target.value))} className="h-8 min-w-0 flex-1 accent-direct" />
            <span className="flex items-center gap-1 rounded-full bg-white p-1">
              <button type="button" aria-label="One property fewer" onClick={() => set(count - 1)} disabled={count === 1} className="grid size-9 place-items-center rounded-full bg-muted disabled:opacity-40"><Minus className="size-4" aria-hidden /></button>
              <button type="button" aria-label="One property more" onClick={() => set(count + 1)} disabled={count === paid.properties} className="grid size-9 place-items-center rounded-full bg-muted disabled:opacity-40"><Plus className="size-4" aria-hidden /></button>
            </span>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">More than {paid.properties}? <Link href="/contact" className="link">Talk to us</Link>.</p>
          <dl className="mt-7 rounded-2xl bg-white p-4 text-sm tabular-nums">
            <div className="flex justify-between gap-4 py-1"><dt>{count} × {rupees(each)}</dt><dd>{rupees(total)}</dd></div>
            <div className="flex justify-between gap-4 py-1"><dt>GST ({GST_RATE_PERCENT}%)</dt><dd>{rupees(withGst(total) - total)}</dd></div>
            <div className="mt-1 flex justify-between gap-4 border-t border-border pt-2 text-base font-bold"><dt>A month, after your free one</dt><dd>{rupees(withGst(total))}</dd></div>
          </dl>
        </div>
        <div className="flex flex-col p-6 sm:p-10">
          <p className="inline-flex items-center gap-2 self-start rounded-full border border-[#f1dca0] bg-[#fdf3d3] px-4 py-2 text-xs font-bold text-[#73520a]">
            <Tag className="size-3.5" aria-hidden />
            {seatsLeft === null ? "Founding 100: Limited places" : `Founding 100: ${seatsLeft} of 100 places left`}
          </p>
          <p className="mt-4 rounded-2xl bg-tint px-4 py-3 font-bold">First property free for 1 month</p>
          <div aria-live="polite">
            <p className="mt-5 text-sm font-semibold text-muted-foreground">Each live property, a month</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <b className="text-6xl tabular-nums">{rupees(each)}</b>
              <span className="font-semibold text-muted-foreground">+ GST</span>
              {founding && <s className="text-xl text-muted-foreground">{rupees(PRO_PRICE_PAISE)}</s>}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {founding
                ? `Founding price: 50% off for the first 100 hosts, locked for as long as you stay. Regular price ${rupees(PRO_PRICE_PAISE)} + GST.`
                : `The first 100 hosts pay ${rupees(FOUNDING_PRICE_PAISE)} + GST, locked for as long as they stay.`}
            </p>
          </div>
          <ul className="mt-6 flex flex-1 flex-col gap-2.5">
            {included.map((t) => <li key={t} className="flex gap-2.5"><Check aria-hidden className="mt-1 size-4 shrink-0 text-direct" />{t}</li>)}
          </ul>
          <Link href="/signin" className="btn btn-cta btn-lg mt-7 w-full">Get started</Link>
          <p className="mt-3 text-center text-xs text-muted-foreground">The free month starts when your first property goes live.</p>
        </div>
      </div>
    </section>
  );
}
