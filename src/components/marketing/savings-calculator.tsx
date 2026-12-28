"use client";

import { useId, useState } from "react";
import { formatINR } from "@/lib/format";

const COMMISSION_PERCENT = 15;

/** A calculator the visitor controls. The assumption is stated on screen, and nothing here is a claim about other hosts. */
export function SavingsCalculator() {
  const id = useId();
  const [revenue, setRevenue] = useState(100_000);
  const [direct, setDirect] = useState(30);
  const monthly = Math.round(((revenue * direct) / 100) * (COMMISSION_PERCENT / 100));
  return (
    <section aria-labelledby={`${id}-t`} className="on-deep bg-deep text-white">
      <div className="wrap grid gap-10 py-16 sm:py-24 lg:grid-cols-2">
        <div>
          <h2 id={`${id}-t`} className="text-3xl sm:text-[2.75rem]">What repeat guests cost you</h2>
          <p className="mt-4 max-w-md text-lg text-white/80">Move the sliders to match your homes. The number is what you would keep by taking some of those stays on your own site.</p>
          <label htmlFor={`${id}-r`} className="mt-8 flex justify-between gap-3 font-semibold">
            Bookings in a month <span className="tabular-nums">{formatINR(revenue)}</span>
          </label>
          <input id={`${id}-r`} type="range" min={10_000} max={500_000} step={10_000} value={revenue} onChange={(e) => setRevenue(Number(e.target.value))} className="mt-2 h-8 w-full accent-marigold" />
          <label htmlFor={`${id}-d`} className="mt-5 flex justify-between gap-3 font-semibold">
            Share booked direct <span className="tabular-nums">{direct}%</span>
          </label>
          <input id={`${id}-d`} type="range" min={0} max={100} step={5} value={direct} onChange={(e) => setDirect(Number(e.target.value))} className="mt-2 h-8 w-full accent-marigold" />
        </div>
        <div className="flex flex-col justify-center" aria-live="polite">
          <p className="text-lg text-white/80">You would keep about</p>
          <p className="font-heading text-6xl font-bold text-marigold tabular-nums sm:text-8xl">{formatINR(monthly)}</p>
          <p className="text-lg">a month, or {formatINR(monthly * 12)} a year.</p>
          <p className="mt-6 max-w-md text-sm text-white/65">An estimate. It assumes travel sites take about {COMMISSION_PERCENT}% in commission and fees; yours may differ. Occupi charges no commission on direct bookings.</p>
        </div>
      </div>
    </section>
  );
}
