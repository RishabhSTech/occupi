"use client";

import { useId, useState } from "react";
import { formatINR } from "@/lib/format";

const COMMISSION_PERCENT = 15;

/** A calculator the visitor controls. The assumption is stated on screen, and nothing here is a claim about other hosts. */
export function SavingsCalculator() {
  const id = useId();
  const [revenue, setRevenue] = useState(100_000);
  const [direct, setDirect] = useState(30);
  const saved = Math.round(((revenue * direct) / 100) * (COMMISSION_PERCENT / 100));
  return (
    <section aria-labelledby={`${id}-t`} className="mx-auto max-w-3xl px-4 py-10">
      <h2 id={`${id}-t`} className="text-center text-2xl font-semibold sm:text-3xl">What would direct bookings save you?</h2>
      <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <label htmlFor={`${id}-r`} className="flex justify-between text-sm font-medium">Monthly booking value <span className="tabular-nums">{formatINR(revenue)}</span></label>
        <input id={`${id}-r`} type="range" min={10_000} max={500_000} step={10_000} value={revenue} onChange={(e) => setRevenue(Number(e.target.value))} className="mt-2 w-full accent-[var(--primary)]" />
        <label htmlFor={`${id}-d`} className="mt-5 flex justify-between text-sm font-medium">Share booked direct <span className="tabular-nums">{direct}%</span></label>
        <input id={`${id}-d`} type="range" min={0} max={100} step={5} value={direct} onChange={(e) => setDirect(Number(e.target.value))} className="mt-2 w-full accent-[var(--primary)]" />
        <p className="mt-6 rounded-xl bg-accent p-4 text-center">You would keep about <strong className="text-2xl tabular-nums">{formatINR(saved)}</strong> a month</p>
        <p className="mt-3 text-xs text-muted-foreground">An estimate. It assumes travel sites take about {COMMISSION_PERCENT}% in commission and fees; the real figure depends on the site. Occupi charges no commission on direct bookings.</p>
      </div>
    </section>
  );
}
