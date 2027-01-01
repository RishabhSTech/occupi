"use client";

import { CalendarSync, Check, Globe, IndianRupee, Lock, Mail, Phone, Sun, TriangleAlert, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { CHANNEL_NAME, ChannelMark, type Channel } from "./kit";

/* The hero's moving picture: one week for one sample home, shown six ways. */

type SceneId = "email" | "links" | "walkin" | "site" | "today" | "money";

const CHIPS: { id: SceneId; title: string; sub: string; icon: LucideIcon }[] = [
  { id: "email", title: "Email bookings", sub: "On Pro, from your inbox", icon: Mail },
  { id: "links", title: "Calendar links", sub: "Close dates both ways", icon: CalendarSync },
  { id: "walkin", title: "Walk-ins", sub: "Phone and WhatsApp", icon: Phone },
  { id: "site", title: "Booking website", sub: "Guests ask to book", icon: Globe },
  { id: "today", title: "Today", sub: "Who arrives, who leaves", icon: Sun },
  { id: "money", title: "0% commission", sub: "Keep the whole stay", icon: IndianRupee },
];

const DAYS = ["Mon 11", "Tue 12", "Wed 13", "Thu 14", "Fri 15", "Sat 16", "Sun 17"];
const PRICES = ["6.5k", "6.5k", "6.5k", "6.5k", "7k", "7.5k", "6.5k"];
const ROWS: Channel[] = ["airbnb", "booking", "agoda", "site", "phone"];
const BAR: Record<Channel, string> = { airbnb: "bg-airbnb", booking: "bg-booking", agoda: "bg-agoda", site: "bg-direct", phone: "bg-ink" };

type Stay = { row: Channel; from: number; nights: number; label: string; request?: boolean };
type Week = { tag: string; bad?: boolean; stays: Stay[]; closed?: number[]; toast: { title: string; body: string } };

const WEEKS: Record<"before" | "email" | "links" | "walkin" | "site", Week> = {
  before: {
    tag: "Without Occupi", bad: true,
    stays: [{ row: "airbnb", from: 3, nights: 3, label: "Asha · 3 nights" }, { row: "booking", from: 4, nights: 2, label: "Rahul · 2 nights" }],
    toast: { title: "Double booking", body: "Same home, same nights, two guests." },
  },
  email: {
    tag: "With Occupi",
    stays: [{ row: "airbnb", from: 3, nights: 3, label: "Asha · 3 nights" }], closed: [3, 4, 5],
    toast: { title: "Airbnb email read", body: "Asha is on the calendar. Your links show those nights as taken." },
  },
  links: {
    tag: "Calendar links",
    stays: [{ row: "booking", from: 1, nights: 3, label: "Rahul · 3 nights" }], closed: [1, 2, 3],
    toast: { title: "Dates passed on", body: "Each site closes them when it next reads your link." },
  },
  walkin: {
    tag: "Added by hand",
    stays: [{ row: "phone", from: 0, nights: 2, label: "Sunil · 2 nights" }], closed: [0, 1],
    toast: { title: "Phone booking saved", body: "2 nights, ₹13,000 before tax." },
  },
  site: {
    tag: "Your booking site",
    stays: [{ row: "site", from: 2, nights: 3, label: "Meera · request", request: true }],
    toast: { title: "New request from Meera", body: "You confirm it, and she pays you." },
  },
};

function WeekGrid({ week }: { week: Week }) {
  return (
    <div className="rounded-2xl bg-white p-3 sm:p-4">
      <div className="grid grid-cols-[2.25rem_1fr] gap-x-2 sm:grid-cols-[8.75rem_1fr]">
        <span />
        <div className="grid grid-cols-7 gap-1">
          {DAYS.map((d) => {
            const [day, n] = d.split(" ");
            return <span key={d} className="text-center text-[0.6875rem] text-muted-foreground"><span className="hidden sm:inline">{day} </span><b className="text-ink">{n}</b></span>;
          })}
        </div>
        {ROWS.map((row) => {
          const mine = week.stays.filter((s) => s.row === row);
          return (
            <div key={row} className="contents">
              <span className="mt-1.5 flex items-center gap-2 text-[0.8125rem] font-medium">
                <ChannelMark channel={row} className="size-9" />
                <span className="hidden whitespace-nowrap sm:inline">{row === "site" ? "Website" : CHANNEL_NAME[row]}</span>
              </span>
              <div className="relative mt-1.5 grid h-11 grid-cols-7 gap-1">
                {DAYS.map((d, i) => {
                  const closed = week.closed?.includes(i) && mine.length === 0;
                  return closed ? (
                    <span key={d} className="pop-in grid place-items-center rounded-lg bg-tint text-direct" style={{ animationDelay: `${(i % 3) * 90}ms` }}>
                      <Lock className="size-3.5" />
                    </span>
                  ) : (
                    <span key={d} className="grid place-items-center rounded-lg bg-muted text-[0.6875rem] text-muted-foreground/80">{PRICES[i]}</span>
                  );
                })}
                {mine.map((s) => (
                  <span key={s.label} className={cn("pop-in absolute inset-y-1 flex items-center overflow-hidden rounded-lg px-2 text-[0.6875rem] font-semibold whitespace-nowrap", s.request ? "border-2 border-dashed border-direct bg-tint text-direct" : cn("text-white", BAR[s.row]))}
                    style={{ left: `${(s.from / 7) * 100}%`, width: `${(s.nights / 7) * 100}%` }}>
                    {s.label}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Today() {
  const rows = [
    { tone: "bg-airbnb", who: "Asha, 2 guests", what: "Arrives 2 pm · Palm Court" },
    { tone: "bg-booking", who: "Rahul, 4 guests", what: "Leaves 11 am · Deodar Cottage" },
    { tone: "bg-direct", who: "Vikram, 1 guest", what: "Staying · Lake Room" },
  ];
  return (
    <div className="rounded-2xl bg-white p-4 sm:p-5">
      <p className="font-bold">Today, Saturday 16 January</p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[["1", "arriving"], ["1", "leaving"], ["1", "staying"]].map(([n, l]) => (
          <p key={l} className="rounded-xl bg-tint py-2.5"><b className="block text-2xl text-direct">{n}</b><span className="text-xs text-muted-foreground">{l}</span></p>
        ))}
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {rows.map((r, i) => (
          <li key={r.who} className="pop-in flex items-center gap-3 rounded-xl border border-border p-3" style={{ animationDelay: `${i * 120}ms` }}>
            <span className={cn("h-8 w-1.5 rounded-full", r.tone)} />
            <span><span className="block text-sm font-semibold">{r.who}</span><span className="block text-xs text-muted-foreground">{r.what}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Money() {
  const bars = [
    { label: "Same stay through a travel site, at 15% fees", keep: 85, amount: "₹11,050", tone: "bg-other" },
    { label: "Booked on your Occupi site", keep: 100, amount: "₹13,000", tone: "bg-direct" },
  ];
  return (
    <div className="rounded-2xl bg-white p-5 sm:p-7">
      <p className="text-sm text-muted-foreground">2 nights in Palm Court</p>
      <p className="text-3xl font-bold">₹13,000</p>
      {bars.map((b) => (
        <div key={b.label} className="mt-6">
          <p className="flex justify-between gap-3 text-sm"><span>{b.label}</span><b className="whitespace-nowrap">{b.amount}</b></p>
          <span className="mt-2 block h-9 rounded-lg bg-muted"><span className={cn("block h-full rounded-lg", b.tone)} style={{ width: `${b.keep}%` }} /></span>
        </div>
      ))}
      <p className="mt-6 flex items-center gap-2 text-sm font-semibold text-direct"><Check className="size-4" /> Occupi takes no commission</p>
    </div>
  );
}

export function HeroStage() {
  const [scene, setScene] = useState<SceneId>("email");
  const [fixed, setFixed] = useState(false);
  const [touched, setTouched] = useState(false);

  // The first scene shows the problem, then the fix.
  useEffect(() => {
    if (scene !== "email") return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(() => setFixed(true), still ? 0 : 2800);
    return () => window.clearTimeout(t);
  }, [scene]);

  // Moves through the six until the visitor picks one.
  useEffect(() => {
    if (touched || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => {
      const next = CHIPS[(CHIPS.findIndex((c) => c.id === scene) + 1) % CHIPS.length].id;
      if (next === "email") setFixed(false);
      setScene(next);
    }, scene === "email" ? 7000 : 4200);
    return () => window.clearTimeout(t);
  }, [scene, touched]);

  function pick(id: SceneId) {
    setTouched(true);
    if (id === "email") setFixed(false);
    setScene(id);
  }

  const week = scene === "email" ? WEEKS[fixed ? "email" : "before"] : scene === "today" || scene === "money" ? null : WEEKS[scene];
  const tag = week ? week.tag : scene === "today" ? "Your morning" : "Direct bookings";

  return (
    <div>
      <div className="lift relative overflow-hidden rounded-[2rem] bg-night p-3.5 sm:p-5">
        <span aria-hidden className="absolute inset-0 [background-image:radial-gradient(rgb(255_255_255_/_0.09)_1px,transparent_1px)] [background-size:18px_18px]" />
        <span aria-hidden className={cn("absolute -top-24 -right-16 size-72 rounded-full blur-3xl transition-colors duration-700", week?.bad ? "bg-[#c0283c]/40" : "bg-direct/50")} />
        <div className="relative flex min-h-[26.5rem] flex-col sm:min-h-[27.5rem]" aria-live="off">
          <p className={cn("self-start rounded-full px-3.5 py-1.5 text-xs font-bold", week?.bad ? "bg-[#c0283c]/30 text-[#ffb4bd]" : "bg-direct/35 text-[#cfe0ff]")}>{tag}</p>
          <div className="my-auto py-3">
            {week ? <WeekGrid key={tag} week={week} /> : scene === "today" ? <Today /> : <Money />}
          </div>
          {week && (
            <div key={week.toast.title} className="pop-in flex items-center gap-3 rounded-2xl bg-white p-3.5 sm:mx-6">
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-full text-white", week.bad ? "bg-[#c0283c]" : "bg-direct")}>
                {week.bad ? <TriangleAlert className="size-5" /> : <Check className="size-5" />}
              </span>
              <p className="text-sm leading-snug"><b className="block">{week.toast.title}</b><span className="text-muted-foreground">{week.toast.body}</span></p>
            </div>
          )}
        </div>
      </div>
      <div role="group" aria-label="What Occupi does" className="mt-4 grid grid-cols-2 gap-2.5 xl:grid-cols-3">
        {CHIPS.map((c) => (
          <button key={c.id} type="button" aria-pressed={scene === c.id} onClick={() => pick(c.id)}
            className={cn("flex items-center gap-3 rounded-2xl border bg-white p-3 text-left transition-colors", scene === c.id ? "border-direct ring-1 ring-direct" : "border-border hover:border-input")}>
            <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", scene === c.id ? "bg-direct text-white" : "bg-muted text-muted-foreground")}><c.icon className="size-[1.125rem]" aria-hidden /></span>
            <span className="min-w-0"><span className="block text-sm leading-tight font-bold">{c.title}</span><span className="block text-xs leading-snug text-muted-foreground">{c.sub}</span></span>
          </button>
        ))}
      </div>
    </div>
  );
}
