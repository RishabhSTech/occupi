"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { CalendarDays, Loader2 } from "lucide-react";
import { CalendarSkeleton } from "@/components/ui/calendar-skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDateShort } from "@/lib/format";
import { cn } from "@/lib/utils";

// Loaded on demand: the calendar only renders inside the popover below.
const Calendar = dynamic(() => import("@/components/ui/calendar").then((m) => m.Calendar), {
  ssr: false,
  loading: () => <CalendarSkeleton months={1} />,
});

const pad = (n: number) => String(n).padStart(2, "0");
const toISO = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Guest-facing date picker that greys out nights already taken, so unavailable dates are visible before the guest commits. */
export function DateRangePicker({
  propertySlug,
  apiBase = "",
  checkIn,
  checkOut,
  onChange,
  className,
}: {
  propertySlug: string;
  apiBase?: string;
  checkIn: string;
  checkOut: string;
  onChange: (next: { checkIn: string; checkOut: string }) => void;
  className?: string;
}) {
  const [blocked, setBlocked] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${apiBase}/api/public/availability?property=${encodeURIComponent(propertySlug)}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => setBlocked(new Set<string>(data.blockedDates ?? [])))
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [apiBase, propertySlug]);

  const selected: DateRange | undefined = useMemo(() => {
    if (!checkIn) return undefined;
    return { from: new Date(`${checkIn}T00:00:00`), to: checkOut ? new Date(`${checkOut}T00:00:00`) : undefined };
  }, [checkIn, checkOut]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const isBlocked = (date: Date) => blocked.has(toISO(date));

  /** Rejects a range that straddles a blocked night, not just blocked endpoints. */
  function rangeIsClean(from: Date, to: Date) {
    for (let d = new Date(from); d < to; d.setDate(d.getDate() + 1)) if (isBlocked(d)) return false;
    return true;
  }

  /** While choosing check-out, a booked night is fine as the last day: the guest leaves that morning. */
  function isDisabled(date: Date) {
    if (!isBlocked(date)) return false;
    if (!checkIn || checkOut) return true;
    const from = new Date(`${checkIn}T00:00:00`);
    return !(date > from && rangeIsClean(from, date));
  }

  function handleSelect(range: DateRange | undefined) {
    if (!range?.from) return onChange({ checkIn: "", checkOut: "" });
    if (!range.to) return onChange({ checkIn: toISO(range.from), checkOut: "" });
    if (!rangeIsClean(range.from, range.to)) return onChange({ checkIn: toISO(range.to), checkOut: "" });
    onChange({ checkIn: toISO(range.from), checkOut: toISO(range.to) });
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            className={cn(
              "flex w-full items-center gap-2.5 rounded-lg border border-input bg-background px-3 py-2.5 text-left text-sm transition-colors hover:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              className,
            )}
          >
            <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
            <span className="flex-1">
              {checkIn && checkOut ? (
                <span className="font-medium text-foreground">
                  {formatDateShort(checkIn)} to {formatDateShort(checkOut)}
                </span>
              ) : checkIn ? (
                <span className="text-muted-foreground">From {formatDateShort(checkIn)}, now pick check-out</span>
              ) : (
                <span className="text-muted-foreground">Add your dates</span>
              )}
            </span>
            {loading && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
          </button>
        }
      />
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="range"
          min={1}
          selected={selected}
          onSelect={handleSelect}
          numberOfMonths={1}
          disabled={[{ before: today }, isDisabled]}
          defaultMonth={checkIn ? new Date(`${checkIn}T00:00:00`) : today}
          className="[--cell-size:--spacing(9)]"
        />
        <div className="flex items-center gap-4 border-t border-border px-3 py-2.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-full bg-primary" />
            Selected
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-full bg-muted line-through" />
            Already booked
          </span>
        </div>
      </PopoverContent>
    </Popover>
  );
}
