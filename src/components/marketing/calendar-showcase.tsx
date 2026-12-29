"use client";

import { CalendarDays, ChevronLeft, ChevronRight, House, Inbox, Lock, Plus, Smartphone, Sun, Tag, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { OccupiMark } from "@/components/site/occupi-mark";
import { cn } from "@/lib/utils";
import { ChannelMark, HomeScene, SectionTitle, type Channel, type SceneKind } from "./kit";

/* A laptop and a phone showing the calendar, filled with sample homes. Empty nights can be tapped. */

const HOMES: { name: string; city: string; price: string; scene: SceneKind }[] = [
  { name: "Palm Court", city: "Goa", price: "₹6,500", scene: "beach" },
  { name: "Deodar Cottage", city: "Manali", price: "₹4,200", scene: "hills" },
  { name: "Lake Room", city: "Udaipur", price: "₹3,800", scene: "lake" },
  { name: "Garden Room", city: "Goa", price: "₹3,200", scene: "garden" },
];

const DATES = [["Fri", 8], ["Sat", 9], ["Sun", 10], ["Mon", 11], ["Tue", 12], ["Wed", 13], ["Thu", 14], ["Fri", 15], ["Sat", 16], ["Sun", 17]] as const;
const TODAY = 1;

type Stay = { home: number; from: number; nights: number; channel: Channel | "block"; who: string };
const STAYS: Stay[] = [
  { home: 0, from: 1, nights: 3, channel: "airbnb", who: "Asha · 2 guests" },
  { home: 0, from: 6, nights: 3, channel: "site", who: "Farah · 4 guests" },
  { home: 1, from: 0, nights: 2, channel: "booking", who: "Rahul · 4 guests" },
  { home: 1, from: 5, nights: 2, channel: "block", who: "Repairs" },
  { home: 2, from: 0, nights: 2, channel: "site", who: "Vikram" },
  { home: 2, from: 4, nights: 4, channel: "agoda", who: "Meera · 2 guests" },
  { home: 3, from: 3, nights: 3, channel: "phone", who: "Neil · phoned" },
];

const TONE: Record<Stay["channel"], string> = {
  airbnb: "border-airbnb bg-[#fdecef] text-[#a81f34]",
  booking: "border-booking bg-booking text-white",
  agoda: "border-agoda bg-[#fbf0d5] text-[#6e4a00]",
  site: "border-direct bg-direct text-white",
  phone: "border-ink bg-ink text-white",
  block: "border-other bg-muted text-muted-foreground [background-image:repeating-linear-gradient(135deg,transparent,transparent_5px,rgb(100_112_138/0.18)_5px,rgb(100_112_138/0.18)_8px)]",
};

function covers(list: Stay[], home: number, day: number) {
  return list.some((s) => s.home === home && day >= s.from && day < s.from + s.nights);
}

function Laptop() {
  const [added, setAdded] = useState<Stay[]>([]);
  const stays = [...STAYS, ...added];
  const nav: [string, LucideIcon, boolean][] = [["Today", Sun, false], ["Calendar", CalendarDays, true], ["Bookings", Inbox, false], ["Homes", House, false]];
  return (
    <div>
      <div className="rounded-t-[1.5rem] border-[10px] border-b-0 border-[#1c1f27] bg-white">
        <div className="flex items-center gap-6 border-b border-border px-4 pt-3">
          <OccupiMark className="mb-2.5 size-7" />
          {nav.map(([label, Icon, on]) => (
            <span key={label} className={cn("flex items-center gap-1.5 border-b-2 pb-3 text-sm font-semibold", on ? "border-direct text-direct" : "border-transparent text-muted-foreground")}><Icon className="size-4" aria-hidden />{label}</span>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
          <span className="flex items-center gap-2 text-sm font-semibold" aria-hidden>
            <span className="grid size-8 place-items-center rounded-lg border border-border"><ChevronLeft className="size-4" /></span>
            <span className="rounded-lg border border-border px-3 py-1.5">8 – 17 January</span>
            <span className="grid size-8 place-items-center rounded-lg border border-border"><ChevronRight className="size-4" /></span>
          </span>
          {added.length > 0 ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAdded([])}>Clear what I added</button>
          ) : (
            <span aria-hidden className="flex items-center gap-1.5 rounded-lg bg-direct px-3 py-2 text-sm font-semibold text-white"><Plus className="size-4" /> Add booking</span>
          )}
        </div>
        <div className="grid grid-cols-[13rem_1fr]">
          <p className="border-r border-b border-border px-4 py-3 text-sm font-bold">Homes (4)</p>
          <div className="grid grid-cols-10 border-b border-border">
            {DATES.map(([d, n], i) => (
              <p key={n} className={cn("py-1.5 text-center text-[0.6875rem] text-muted-foreground", (d === "Sat" || d === "Sun") && "bg-muted")}>
                {d}<b className={cn("mx-auto grid size-6 place-items-center rounded-full text-sm text-ink", i === TODAY && "bg-direct text-white")}>{n}</b>
              </p>
            ))}
          </div>
          {HOMES.map((h, home) => (
            <div key={h.name} className="contents">
              <div className="flex items-center gap-3 border-r border-b border-border px-4 py-3">
                <HomeScene kind={h.scene} className="size-12 rounded-xl" />
                <p className="text-sm leading-tight font-bold">{h.name}<span className="block text-xs font-normal text-muted-foreground">{h.city}</span></p>
              </div>
              <div className="relative grid grid-cols-10 border-b border-border">
                {DATES.map(([d, n], day) => {
                  const taken = covers(stays, home, day);
                  return (
                    <button key={n} type="button" disabled={taken} onClick={() => setAdded((a) => [...a, { home, from: day, nights: 1, channel: "phone", who: "You" }])}
                      aria-label={`Add a booking: ${h.name}, ${n} January`}
                      className={cn("group flex h-[4.75rem] items-end justify-center border-r border-border pb-1.5 text-[0.6875rem] text-muted-foreground last:border-r-0", (d === "Sat" || d === "Sun") && "bg-muted", !taken && "hover:bg-tint")}>
                      {!taken && <span>{h.price}</span>}
                    </button>
                  );
                })}
                <span aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 bg-direct" style={{ left: `${((TODAY + 0.5) / 10) * 100}%` }} />
                {stays.filter((s) => s.home === home).map((s) => (
                  <span key={`${s.from}-${s.who}`} className={cn("pop-in pointer-events-none absolute top-3 flex h-8 items-center gap-1.5 overflow-hidden rounded-lg border-l-4 px-1.5 text-xs font-semibold whitespace-nowrap", TONE[s.channel])}
                    style={{ left: `calc(${(s.from / 10) * 100}% + 3px)`, width: `calc(${(s.nights / 10) * 100}% - 6px)` }}>
                    {s.channel === "block" ? <Lock className="size-3.5 shrink-0" aria-hidden /> : <ChannelMark channel={s.channel} className="size-5 !rounded-md" />}
                    {s.who}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 px-4 py-2.5 text-xs text-muted-foreground" aria-label="Colour key">
          {([["Airbnb", "bg-airbnb"], ["Booking.com", "bg-booking"], ["Agoda", "bg-agoda"], ["Your website", "bg-direct"], ["Walk-in", "bg-ink"], ["Blocked", "bg-other"]] as const).map(([l, t]) => (
            <li key={l} className="flex items-center gap-1.5"><span aria-hidden className={cn("size-2.5 rounded-[3px]", t)} />{l}</li>
          ))}
        </ul>
      </div>
      <div aria-hidden className="relative -mx-8 h-4 rounded-b-2xl bg-gradient-to-b from-[#d7dbe4] to-[#b9bfcc]"><span className="absolute top-0 left-1/2 h-2 w-32 -translate-x-1/2 rounded-b-lg bg-[#aab1c0]" /></div>
    </div>
  );
}

function Phone({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("lift w-[16.5rem] rounded-[2.75rem] border-[9px] border-[#1c1f27] bg-white p-3.5 pb-3", className)}>
      <span className="mx-auto mb-3 block h-5 w-24 rounded-full bg-[#1c1f27]" />
      <p className="text-lg font-bold">Calendar</p>
      <p className="mt-2 flex gap-1.5 text-[0.6875rem] font-semibold"><span className="rounded-full bg-ink px-2.5 py-1 text-white">All 4</span><span className="rounded-full bg-tint px-2.5 py-1 text-direct">This week</span></p>
      <div className="mt-3 flex flex-col divide-y divide-border">
        {HOMES.map((h, home) => (
          <div key={h.name} className="py-2.5">
            <p className="flex items-center gap-2 text-xs font-bold"><HomeScene kind={h.scene} className="size-7 rounded-lg" />{h.name}</p>
            <div className="relative mt-1.5 grid h-7 grid-cols-6 gap-0.5">
              {Array.from({ length: 6 }, (_, i) => <span key={i} className="rounded bg-muted" />)}
              {STAYS.filter((s) => s.home === home && s.from < 6).map((s) => (
                <span key={s.who} className={cn("absolute inset-y-0.5 flex items-center overflow-hidden rounded-md border-l-[3px] px-1 text-[0.625rem] font-semibold whitespace-nowrap", TONE[s.channel])}
                  style={{ left: `${(s.from / 6) * 100}%`, width: `${(Math.min(s.nights, 6 - s.from) / 6) * 100}%` }}>
                  {s.who.split(" ")[0]}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 flex justify-around border-t border-border pt-3 text-muted-foreground"><Sun className="size-5" /><CalendarDays className="size-5 text-direct" /><Inbox className="size-5" /><House className="size-5" /></p>
    </div>
  );
}

const POINTS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: CalendarDays, title: "Every home, one view", body: "One row per home or room, coloured by where the stay came from." },
  { icon: Tag, title: "Price on free nights", body: "Your nightly price sits in every empty box." },
  { icon: Lock, title: "Block or book any date", body: "Repairs, family or a guest at the door." },
  { icon: Smartphone, title: "Works on your phone", body: "Open it in the browser. No app store." },
];

export function CalendarShowcase() {
  return (
    <section id="calendar" aria-labelledby="calendar-title" className="scroll-mt-20 bg-gradient-to-b from-white to-tint">
      <div className="wrap py-16 sm:py-24">
        <SectionTitle id="calendar-title" eyebrow="One calendar" title="One calendar to" accent="see everything">
          Airbnb, Booking.com, Agoda, your own site and the guest who phoned, side by side.
        </SectionTitle>
        <div className="relative mt-12 hidden lg:block">
          <p className="absolute -top-5 right-56 z-10 flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-white"><span aria-hidden className="size-2.5 rounded-full bg-direct" />Try it: click an empty date</p>
          <div className="lift rounded-[1.5rem] pr-44"><Laptop /></div>
          <Phone className="absolute right-0 -bottom-6" />
        </div>
        <div className="mt-10 flex justify-center lg:hidden"><Phone /></div>
        <ul className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {POINTS.map((p) => (
            <li key={p.title}>
              <span className="grid size-11 place-items-center rounded-xl bg-white text-direct shadow-sm ring-1 ring-border"><p.icon className="size-5" aria-hidden /></span>
              <h3 className="mt-4 text-lg">{p.title}</h3>
              <p className="mt-1 text-muted-foreground">{p.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

