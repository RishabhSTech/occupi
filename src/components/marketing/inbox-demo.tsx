"use client";

import { Check, Mail, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { SourceLegend, StayTimeline } from "@/components/stay-timeline";
import { cn } from "@/lib/utils";
import { sampleDays, sampleRows, STANDING_STAYS, type SampleStay } from "./sample";

type Mailing = { id: string; from: string; dot: string; subject: string; detail: string; stay?: SampleStay; cancels?: string; result: string };

const MAIL: Mailing[] = [
  {
    id: "a", from: "Airbnb", dot: "bg-airbnb", subject: "Reservation confirmed: Asha arrives 9 Jan", detail: "Palm Court, 3 nights, 2 guests",
    stay: { id: "a", home: "palm", from: 1, nights: 3, source: "AIRBNB", guest: "Asha" },
    result: "Asha's 3 nights are on the calendar. Your Booking.com and Agoda calendar links now show them as booked.",
  },
  {
    id: "b", from: "Booking.com", dot: "bg-booking", subject: "New booking: Rahul, 2 nights", detail: "Deodar Cottage, 8 to 10 Jan",
    stay: { id: "b", home: "deodar", from: 0, nights: 2, source: "BOOKING_COM", guest: "Rahul" },
    result: "Rahul is on the calendar. Your Airbnb and Agoda calendar links now show those nights as booked.",
  },
  {
    id: "c", from: "Agoda", dot: "bg-agoda", subject: "Booking confirmed for Meera", detail: "Lake Room, 12 to 16 Jan",
    stay: { id: "c", home: "lake", from: 4, nights: 4, source: "AGODA", guest: "Meera" },
    result: "Meera's 4 nights are on the calendar, and closed on your Airbnb and Booking.com links.",
  },
  {
    id: "x", from: "Airbnb", dot: "bg-airbnb", subject: "Reservation cancelled: Asha, 9 Jan", detail: "Palm Court",
    cancels: "a",
    result: "Asha cancelled, so the 3 nights are open again on every link.",
  },
];

const AUTOPLAY = ["a", "b", "c"];

export function InboxDemo() {
  const days = sampleDays(12);
  const [opened, setOpened] = useState<string[]>([]);
  const [last, setLast] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  // One sequence on load: three emails arrive, one at a time. Any click hands control to the visitor.
  useEffect(() => {
    if (touched) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers = AUTOPLAY.map((id, i) =>
      window.setTimeout(() => {
        setOpened((o) => (o.includes(id) ? o : [...o, id]));
        setLast(id);
      }, still ? 0 : 900 + i * 1100),
    );
    return () => timers.forEach(window.clearTimeout);
  }, [touched]);

  function apply(mail: Mailing) {
    setTouched(true);
    setLast(mail.id);
    setOpened((o) => {
      if (mail.cancels) return [...o.filter((id) => id !== mail.cancels && id !== mail.id), mail.id];
      // Re-opening a confirmation brings its stay back, so it drops any later cancellation.
      return [...o.filter((id) => id !== mail.id && MAIL.find((m) => m.id === id)?.cancels !== mail.id), mail.id];
    });
  }

  const cancelled = new Set(MAIL.filter((m) => m.cancels && opened.includes(m.id)).map((m) => m.cancels));
  const stays = [...STANDING_STAYS, ...MAIL.filter((m) => m.stay && opened.includes(m.id) && !cancelled.has(m.id)).map((m) => m.stay!)];
  const note = MAIL.find((m) => m.id === last)?.result ?? "Open an email to see where it lands.";

  return (
    <figure className="overflow-hidden rounded-3xl bg-deep p-2 sm:p-3">
      <div className="grid gap-2 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <div className="on-deep flex flex-col p-3 text-white">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 font-semibold">
              <Mail className="size-4 text-marigold" aria-hidden /> Your inbox
            </p>
            <button
              type="button"
              className="inline-flex min-h-9 items-center gap-1.5 text-sm text-white/75 hover:text-white"
              onClick={() => {
                setOpened([]);
                setLast(null);
                setTouched(false);
              }}
            >
              <RotateCcw className="size-3.5" aria-hidden /> Replay
            </button>
          </div>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {MAIL.map((m) => {
              const done = opened.includes(m.id);
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    aria-pressed={done}
                    onClick={() => apply(m)}
                    className={cn("w-full rounded-xl border p-3 text-left transition-colors", done ? "border-transparent bg-white/10" : "border-white/25 bg-white text-ink hover:bg-mist")}
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold">
                      <span aria-hidden className={cn("size-2.5 rounded-full", m.dot)} />
                      {m.from}
                      {done && <Check className="ml-auto size-4 text-marigold" aria-label="Read" />}
                    </span>
                    <span className="mt-1 block text-[0.9375rem] leading-snug font-semibold">{m.subject}</span>
                    <span className={cn("block text-sm", done ? "text-white/65" : "text-muted-foreground")}>{m.detail}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-white text-ink">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <p className="font-heading text-lg font-semibold">Calendar, 8 to 19 January</p>
            <SourceLegend sources={["DIRECT", "AIRBNB", "BOOKING_COM", "AGODA"]} />
          </div>
          <StayTimeline compact caption="Sample calendar for four homes" rowHeader="Home" days={days} rows={sampleRows(days, stays)} freshIds={new Set(last ? [last] : [])} />
          <p aria-live="polite" className="mt-auto flex min-h-20 items-center bg-mist px-4 py-3 font-medium">{note}</p>
        </div>
      </div>
      <figcaption className="on-deep px-3 pt-2 pb-1 text-sm text-white/65">
        A working demo with sample homes and guests. Airbnb, Booking.com and Agoda read calendar links on their own schedule, so closing there can take a few hours.
      </figcaption>
    </figure>
  );
}
