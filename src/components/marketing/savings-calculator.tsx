"use client";

import { useId, useState } from "react";
import { formatINR } from "@/lib/format";

const COMMISSION_PERCENT = 15;

function Split({ label, keep, fees, total }: { label: string; keep: number; fees: number; total: number }) {
  return (
    <div>
      <p className="font-semibold">{label}</p>
      <div aria-hidden className="mt-2 flex h-11 gap-0.5">
        <span className="rounded-l-lg bg-sky transition-[width]" style={{ width: `${(keep / total) * 100}%` }} />
        <span className="rounded-r-lg bg-marigold transition-[width]" style={{ width: `${(fees / total) * 100}%` }} />
      </div>
      <p className="mt-1.5 flex justify-between gap-3 text-sm">
        <span><span className="mr-1.5 inline-block size-2.5 rounded-sm bg-sky" aria-hidden />You keep <b className="tabular-nums">{formatINR(keep)}</b></span>
        <span><span className="mr-1.5 inline-block size-2.5 rounded-sm bg-marigold" aria-hidden />Fees <b className="tabular-nums">{formatINR(fees)}</b></span>
      </p>
    </div>
  );
}

/** A calculator the visitor controls. The assumption is stated on screen, and nothing here is a claim about other hosts. */
export function SavingsCalculator() {
  const id = useId();
  const [revenue, setRevenue] = useState(100_000);
  const [direct, setDirect] = useState(30);
  const allFees = Math.round((revenue * COMMISSION_PERCENT) / 100);
  const monthly = Math.round((allFees * direct) / 100);
  const fees = allFees - monthly;
  return (
    <section aria-labelledby={`${id}-t`} className="on-deep bg-deep text-white">
      <div className="wrap py-16 sm:py-24">
        <h2 id={`${id}-t`} className="text-center text-3xl sm:text-[2.75rem]">Where your booking money goes</h2>
        <div className="mx-auto mt-10 grid max-w-5xl gap-10 lg:grid-cols-[1fr_1.3fr]">
          <div>
            <label htmlFor={`${id}-r`} className="flex justify-between gap-3 font-semibold">
              Bookings in a month <span className="tabular-nums">{formatINR(revenue)}</span>
            </label>
            <input id={`${id}-r`} type="range" min={10_000} max={500_000} step={10_000} value={revenue} onChange={(e) => setRevenue(Number(e.target.value))} className="mt-2 h-8 w-full accent-marigold" />
            <label htmlFor={`${id}-d`} className="mt-5 flex justify-between gap-3 font-semibold">
              Share booked direct <span className="tabular-nums">{direct}%</span>
            </label>
            <input id={`${id}-d`} type="range" min={0} max={100} step={5} value={direct} onChange={(e) => setDirect(Number(e.target.value))} className="mt-2 h-8 w-full accent-marigold" />
            <div className="mt-8" aria-live="polite">
              <p className="text-white/80">You would keep about</p>
              <p className="font-heading text-6xl font-bold text-marigold tabular-nums">{formatINR(monthly)}</p>
              <p>more a month, {formatINR(monthly * 12)} a year</p>
            </div>
          </div>
          <div className="flex flex-col justify-center gap-7 rounded-3xl bg-white/5 p-5 sm:p-8">
            <Split label="All through travel sites" keep={revenue - allFees} fees={allFees} total={revenue} />
            <Split label={`With ${direct}% booked direct`} keep={revenue - fees} fees={fees} total={revenue} />
            <p className="text-sm text-white/65">An estimate at {COMMISSION_PERCENT}% travel-site fees; yours may differ. Occupi charges no commission.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
