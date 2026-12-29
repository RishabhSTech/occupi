"use client";

import { Check } from "lucide-react";
import { useId, useState } from "react";
import { formatINR } from "@/lib/format";

const COMMISSION_PERCENT = 15;

function Bar({ label, keep, total, tone }: { label: string; keep: number; total: number; tone: string }) {
  return (
    <div>
      <p className="flex flex-wrap justify-between gap-x-3 text-sm"><span className="font-bold">{label}</span><span className="text-muted-foreground">you keep <b className="text-ink tabular-nums">{formatINR(keep)}</b></span></p>
      <span className="mt-2 block h-10 rounded-xl bg-muted"><span aria-hidden className={`block h-full rounded-xl transition-[width] ${tone}`} style={{ width: `${(keep / total) * 100}%` }} /></span>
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
  return (
    <section aria-labelledby={`${id}-t`} className="wrap py-16 sm:py-24">
      <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <div>
          <p className="eyebrow">Your own guests</p>
          <h2 id={`${id}-t`} className="mt-3 text-[2rem] sm:text-5xl">Still paying commission <span className="accent">on repeat guests?</span></h2>
          <p className="mt-4 max-w-lg text-lg text-muted-foreground">A guest who has stayed once can book you directly. Give them your own booking page.</p>
          <ul className="mt-6 flex flex-col gap-3">
            {["Share one link on WhatsApp", "Guests see which nights are free", "They pay you, and you keep it all"].map((t) => (
              <li key={t} className="flex items-center gap-3 font-medium"><span aria-hidden className="grid size-6 place-items-center rounded-full bg-ink text-white"><Check className="size-3.5" /></span>{t}</li>
            ))}
          </ul>
        </div>
        <div className="card lift p-6 sm:p-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <label htmlFor={`${id}-r`} className="text-sm font-semibold">
              <span className="flex justify-between gap-2">Bookings in a month <span className="text-direct tabular-nums">{formatINR(revenue)}</span></span>
              <input id={`${id}-r`} type="range" min={10_000} max={500_000} step={10_000} value={revenue} onChange={(e) => setRevenue(Number(e.target.value))} className="mt-1 h-8 w-full accent-direct" />
            </label>
            <label htmlFor={`${id}-d`} className="text-sm font-semibold">
              <span className="flex justify-between gap-2">Share booked direct <span className="text-direct tabular-nums">{direct}%</span></span>
              <input id={`${id}-d`} type="range" min={0} max={100} step={5} value={direct} onChange={(e) => setDirect(Number(e.target.value))} className="mt-1 h-8 w-full accent-direct" />
            </label>
          </div>
          <div className="mt-6 flex flex-col gap-5">
            <Bar label="All through travel sites" keep={revenue - allFees} total={revenue} tone="bg-other" />
            <Bar label={`With ${direct}% booked direct`} keep={revenue - allFees + monthly} total={revenue} tone="bg-direct" />
          </div>
          <div className="mt-6 flex flex-wrap items-baseline gap-x-3 rounded-2xl bg-tint p-5" aria-live="polite">
            <b className="text-4xl text-direct tabular-nums">{formatINR(monthly)}</b>
            <span className="font-semibold">more a month, {formatINR(monthly * 12)} a year</span>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">An estimate at {COMMISSION_PERCENT}% travel-site fees; yours may differ. Occupi charges no commission.</p>
        </div>
      </div>
    </section>
  );
}
