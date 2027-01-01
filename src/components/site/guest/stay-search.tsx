"use client";

import dynamic from "next/dynamic";
import { useState, useSyncExternalStore } from "react";
import type { DateRange } from "react-day-picker";
import { CalendarDays } from "lucide-react";
import { CalendarSkeleton } from "@/components/ui/calendar-skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDateShort } from "@/lib/format";

const Calendar = dynamic(() => import("@/components/ui/calendar").then((m) => m.Calendar), {
  ssr: false,
  loading: () => <CalendarSkeleton months={1} />,
});

const pad = (n: number) => String(n).padStart(2, "0");
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISO = (iso: string) => new Date(`${iso}T00:00:00`);

const WIDE = "(min-width: 48rem)";
const subscribe = (done: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", done);
  return () => query.removeEventListener("change", done);
};

/**
 * Dates and guests for the whole site. A plain GET form: the chosen stay lands in the page address,
 * and the server answers with which homes are free and what each costs for those nights.
 */
export function StaySearch({ action, maxGuests, checkIn: firstIn = "", checkOut: firstOut = "", guests = 2 }: { action: string; maxGuests: number; checkIn?: string; checkOut?: string; guests?: number }) {
  const [range, setRange] = useState({ checkIn: firstIn, checkOut: firstOut });
  const [open, setOpen] = useState(false);
  const months = useSyncExternalStore(subscribe, () => (window.matchMedia(WIDE).matches ? 2 : 1), () => 1);
  const { checkIn, checkOut } = range;
  const ready = Boolean(checkIn && checkOut);

  function choose(next: DateRange | undefined) {
    if (!next?.from) return setRange({ checkIn: "", checkOut: "" });
    const from = toISO(next.from);
    const to = next.to ? toISO(next.to) : "";
    setRange({ checkIn: from, checkOut: to === from ? "" : to });
    if (to && to !== from) setOpen(false);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <form
      method="get"
      action={action}
      onSubmit={(event) => {
        if (ready) return;
        event.preventDefault();
        setOpen(true);
      }}
      className="glass-strong mt-8 grid gap-2 rounded-2xl p-2 text-foreground sm:grid-cols-[1fr_12rem_auto]"
    >
      <input type="hidden" name="checkIn" value={checkIn} />
      <input type="hidden" name="checkOut" value={checkOut} />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <button type="button" className="flex h-14 items-center gap-4 rounded-xl bg-card px-4 text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
              <CalendarDays aria-hidden className="size-5 shrink-0 text-primary" />
              <span className="min-w-0">
                <span className="block text-sm text-muted-foreground">Check-in and check-out</span>
                <span className="block truncate text-base font-medium">
                  {ready ? `${formatDateShort(checkIn)} to ${formatDateShort(checkOut)}` : checkIn ? `${formatDateShort(checkIn)}, now pick check-out` : "Add your dates"}
                </span>
              </span>
            </button>
          }
        />
        <PopoverContent align="start" className="w-auto p-2">
          <Calendar
            mode="range"
            min={1}
            selected={checkIn ? { from: fromISO(checkIn), to: checkOut ? fromISO(checkOut) : undefined } : undefined}
            onSelect={choose}
            numberOfMonths={months}
            disabled={{ before: today }}
            defaultMonth={checkIn ? fromISO(checkIn) : today}
            className="[--cell-size:--spacing(10)]"
          />
        </PopoverContent>
      </Popover>
      <label className="flex h-14 flex-col justify-center rounded-xl bg-card px-4">
        <span className="text-sm text-muted-foreground">Guests</span>
        <select name="guests" defaultValue={Math.min(guests, maxGuests)} className="-ml-1 cursor-pointer bg-transparent text-base font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          {Array.from({ length: maxGuests }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>{n === 1 ? "1 guest" : `${n} guests`}</option>
          ))}
        </select>
      </label>
      <button type="submit" className="btn btn-primary h-14 rounded-xl px-8">
        See prices
      </button>
    </form>
  );
}
