"use client";

import { useState } from "react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const CHANNELS = ["Airbnb", "Booking.com", "Agoda", "Your site"] as const;
type Channel = (typeof CHANNELS)[number];
type Booking = { channel: Channel; from: number; nights: number; guest: string; action: string; message: string };

const BOOKINGS: Booking[] = [
  { channel: "Airbnb", from: 4, nights: 2, guest: "Priya", action: "An Airbnb email arrives", message: "Priya booked Friday and Saturday on Airbnb. Those nights are closed everywhere else." },
  { channel: "Your site", from: 1, nights: 2, guest: "Arjun", action: "A guest books direct", message: "Arjun asked for Tuesday and Wednesday on your site. No commission on this one." },
  { channel: "Booking.com", from: 6, nights: 1, guest: "Meera", action: "Booking.com confirms", message: "Meera booked Sunday on Booking.com. The calendar closes it for the rest." },
];
const TONE: Record<Channel, string> = { Airbnb: "bg-rose-600", "Booking.com": "bg-blue-700", Agoda: "bg-indigo-700", "Your site": "bg-[#1f6f5c]" };

/** The page's one moving part: press a button and watch a night close on every other channel. */
export function CalendarDemo() {
  const [done, setDone] = useState<number[]>([0]);
  const [last, setLast] = useState(0);
  const booked = done.map((i) => BOOKINGS[i]);
  const cell = (channel: Channel, day: number) => booked.find((b) => day >= b.from && day < b.from + b.nights);

  return (
    <figure className="rounded-2xl border border-border bg-card p-3 text-foreground shadow-xl sm:p-4">
      <figcaption className="flex items-baseline justify-between gap-2 text-sm">
        <strong>Sample Villa, one week</strong>
        <span className="text-xs text-muted-foreground">Sample data</span>
      </figcaption>
      <div className="mt-3 grid grid-cols-[5.5rem_repeat(7,minmax(0,1fr))] gap-1 text-center text-xs">
        <span />
        {DAYS.map((d) => <span key={d} className="text-muted-foreground">{d}</span>)}
        {CHANNELS.map((channel) => (
          <div key={channel} className="contents">
            <span className="flex items-center text-left font-medium">{channel}</span>
            {DAYS.map((d, day) => {
              const b = cell(channel, day);
              if (!b) return <span key={d} className="h-9 rounded-md bg-muted" />;
              const own = b.channel === channel;
              return (
                <span key={`${d}-${b.guest}`} title={own ? `${b.guest}, ${d}` : `Closed, ${d}`} className={`mk-fill flex h-9 items-center justify-center overflow-hidden rounded-md text-[0.65rem] font-semibold ${own ? `${TONE[channel]} text-white` : "bg-[repeating-linear-gradient(45deg,#d8e3df_0_3px,#eef3f1_3px_7px)]"}`}>
                  <span className={own ? "" : "sr-only"}>{own ? b.guest.slice(0, 1) : "Closed"}</span>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <p aria-live="polite" className="mt-3 min-h-10 text-sm">{done.length ? BOOKINGS[last].message : "Every night is open. Try a booking."}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {BOOKINGS.map((b, i) => (
          <button key={b.action} type="button" disabled={done.includes(i)} onClick={() => { setDone((d) => [...d, i]); setLast(i); }} className="min-h-11 rounded-lg border border-input px-3 text-sm font-medium hover:bg-muted disabled:opacity-45">{b.action}</button>
        ))}
        <button type="button" onClick={() => { setDone([]); setLast(0); }} className="min-h-11 px-3 text-sm underline">Clear week</button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Other sites pick up closed nights from your calendar link on their own schedule.</p>
    </figure>
  );
}
