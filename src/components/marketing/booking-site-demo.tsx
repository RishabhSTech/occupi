"use client";

import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

const COLOURS = [
  { name: "Teal", value: "#0b6e74" },
  { name: "Laterite", value: "#9c3d22" },
  { name: "Indigo", value: "#3b3f8f" },
  { name: "Plum", value: "#7a2a5c" },
  { name: "Charcoal", value: "#2f3b36" },
];
const NIGHTLY = 6500;
const CLEANING = 600;
const TAKEN = new Set([9, 10, 11, 16, 17]);
const DATES = Array.from({ length: 14 }, (_, i) => 8 + i);

/** An original drawing standing in for the host's own photos. */
function Scene() {
  return (
    <svg viewBox="0 0 320 180" className="block w-full" role="img" aria-label="Drawing of a house with palm trees by the sea">
      <rect width="320" height="180" fill="#bfe0ea" />
      <circle cx="262" cy="44" r="18" fill="#f6b31a" />
      <path d="M0 112h320v68H0z" fill="#4f9bb0" />
      <path d="M0 132c60-12 120-6 180-2s100 4 140-6v56H0z" fill="#e9d3a5" />
      <path d="M70 80l62-36 62 36z" fill="#8d3b26" />
      <path d="M82 78h100v64H82z" fill="#fbf7ee" />
      <path d="M120 142v-34a12 12 0 0 1 24 0v34z" fill="#0b5a46" />
      <path d="M94 96h16v18H94zM154 96h16v18h-16z" fill="#2f6f86" />
      <path d="M232 150c2-30 0-52-10-72" stroke="#7a5a35" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M222 78c-18-12-34-8-42 4 16-4 30-2 42-4zm0 0c-4-20-18-28-32-28 14 8 22 18 32 28zm0 0c14-16 30-18 42-10-16 0-28 6-42 10zm0 0c18-2 30 10 32 24-10-12-20-18-32-24z" fill="#1d6b45" />
    </svg>
  );
}

export function BookingSiteDemo() {
  const [colour, setColour] = useState(COLOURS[0].value);
  const [from, setFrom] = useState<number | null>(null);
  const [to, setTo] = useState<number | null>(null);
  const [sent, setSent] = useState(false);

  function pick(day: number) {
    setSent(false);
    const clear = (a: number, b: number) => DATES.filter((d) => d >= a && d < b).every((d) => !TAKEN.has(d));
    if (from !== null && to === null && day > from && clear(from, day)) return setTo(day);
    if (TAKEN.has(day)) return;
    setFrom(day);
    setTo(null);
  }

  const nights = from !== null && to !== null ? to - from : 0;

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_auto]">
      <div>
        <h2 className="text-3xl sm:text-[2.75rem]">A booking website with your name on it</h2>
        <p className="mt-4 max-w-lg text-lg">
          Each home gets a page with your photos, amenities, house rules and a calendar that already knows which nights are taken. Guests send a request, you confirm it, and they pay you. Occupi takes nothing from it.
        </p>
        <fieldset className="mt-8">
          <legend className="font-semibold">Try your brand colour</legend>
          <div className="mt-3 flex flex-wrap gap-3">
            {COLOURS.map((c) => (
              <label key={c.value} className={cn("flex min-h-11 cursor-pointer items-center gap-2 rounded-full border bg-white py-1 pr-4 pl-1.5 font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2", colour === c.value ? "border-ink" : "border-input")}>
                <input type="radio" name="brand" value={c.value} checked={colour === c.value} onChange={() => setColour(c.value)} className="sr-only" />
                <span aria-hidden className="size-7 rounded-full" style={{ background: c.value }} />
                {c.name}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="mt-6 text-muted-foreground">Then pick two dates on the phone to see what a guest sees.</p>
      </div>

      <figure className="mx-auto w-full max-w-[21rem]">
        <div className="overflow-hidden rounded-[2.5rem] border-[10px] border-ink bg-white shadow-[0_40px_70px_-35px_rgba(8,58,43,0.55)]">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="font-[family-name:var(--font-display-serif)] text-lg">Palm Court Stays</span>
            <span className="text-xs font-semibold" style={{ color: colour }}>WhatsApp the host</span>
          </div>
          <Scene />
          <div className="p-4">
            <p className="font-[family-name:var(--font-display-serif)] text-2xl leading-tight">Palm Court, Goa</p>
            <p className="text-sm text-muted-foreground">4 guests, 2 bedrooms</p>
            <p className="mt-2"><span className="text-xl font-bold tabular-nums">{formatINR(NIGHTLY)}</span> <span className="text-sm text-muted-foreground">a night</span></p>
            <p className="mt-3 text-sm font-semibold">January</p>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {DATES.map((d) => {
                const taken = TAKEN.has(d);
                const inRange = from !== null && (to === null ? d === from : d >= from && d <= to);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => pick(d)}
                    disabled={taken && !(from !== null && to === null && d > from)}
                    aria-pressed={inRange}
                    aria-label={`${d} January${taken ? ", booked" : ""}`}
                    className={cn("h-9 rounded-md text-sm tabular-nums", taken && !inRange ? "text-muted-foreground/60 line-through" : "hover:bg-muted", inRange && "font-bold text-white")}
                    style={inRange ? { background: colour } : undefined}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
            {nights > 0 && (
              <dl className="mt-3 text-sm">
                <div className="flex justify-between"><dt>{formatINR(NIGHTLY)} x {nights} {nights === 1 ? "night" : "nights"}</dt><dd className="tabular-nums">{formatINR(NIGHTLY * nights)}</dd></div>
                <div className="flex justify-between"><dt>Cleaning fee</dt><dd className="tabular-nums">{formatINR(CLEANING)}</dd></div>
                <div className="mt-1 flex justify-between border-t border-border pt-1 text-base font-bold"><dt>Total</dt><dd className="tabular-nums">{formatINR(NIGHTLY * nights + CLEANING)}</dd></div>
              </dl>
            )}
            {sent ? (
              <p role="status" className="mt-3 flex items-center gap-2 rounded-xl bg-mist p-3 text-sm font-semibold">
                <CheckCircle2 className="size-5 shrink-0" style={{ color: colour }} aria-hidden /> Request sent. Nothing has been charged.
              </p>
            ) : (
              <button type="button" disabled={nights === 0} onClick={() => setSent(true)} className="btn mt-3 w-full text-white" style={{ background: colour }}>
                {nights === 0 ? "Select your dates" : "Request to book"}
              </button>
            )}
          </div>
        </div>
        <figcaption className="mt-3 text-center text-sm text-muted-foreground">Sample home and prices. The drawing stands in for your photos.</figcaption>
      </figure>
    </div>
  );
}
