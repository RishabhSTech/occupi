import Link from "next/link";
import { cn } from "@/lib/utils";
import type { CalendarRow, Cell } from "@/lib/dashboard/calendar-grid";
import { addDays, parseISODate, toISODate } from "@/lib/dates";

const SOURCE_STYLE: Record<string, string> = {
  DIRECT: "bg-emerald-600 text-white",
  AIRBNB: "bg-rose-500 text-white",
  BOOKING_COM: "bg-blue-600 text-white",
  AGODA: "bg-indigo-600 text-white",
  OTHER: "bg-stone-500 text-white",
  ICAL: "bg-stone-300 text-stone-800 [background-image:repeating-linear-gradient(45deg,transparent,transparent_4px,rgba(0,0,0,.08)_4px,rgba(0,0,0,.08)_8px)]",
};
const LEGEND: [string, string][] = [["Direct", "DIRECT"], ["Airbnb", "AIRBNB"], ["Booking.com", "BOOKING_COM"], ["Agoda", "AGODA"], ["Other", "OTHER"], ["Blocked from another calendar", "ICAL"]];
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function cellView(row: CalendarRow, c: Cell, canBook: boolean) {
  if (c.state === "BOOKED") {
    return <Link href={`/admin/reservations/${c.reservationId}`} className={cn("flex h-11 items-center justify-center truncate px-1 text-xs font-medium", SOURCE_STYLE[c.source ?? "OTHER"])} aria-label={`${c.label}, booked ${c.date}`}>{c.label}</Link>;
  }
  if (c.state === "BLOCKED") {
    return <span className={cn("flex h-11 items-center justify-center truncate px-1 text-xs", c.source === "ICAL" ? SOURCE_STYLE.ICAL : "bg-stone-200 text-stone-700")} title={c.label}>{c.source === "ICAL" ? "Blocked" : c.label}</span>;
  }
  const label = c.price != null ? `${Math.round(c.price / 100) / 10}k` : "";
  const body = <span className="flex h-11 items-center justify-center text-[11px] text-muted-foreground tabular-nums">{label}</span>;
  return canBook ? <Link href={`/admin/reservations/new?propertyId=${row.propertyId}&checkIn=${c.date}&checkOut=${toISODate(addDays(parseISODate(c.date), 1))}`} aria-label={`Free ${c.date}, add a booking`} className="block hover:bg-accent">{body}</Link> : body;
}

/** Server-rendered timeline: one row per unit, scrolls sideways on a phone with the unit names pinned. */
export function CalendarTimeline({ days, rows, canBook }: { days: string[]; rows: CalendarRow[]; canBook: boolean }) {
  return (
    <div>
      <ul aria-label="Colour key" className="mb-3 flex flex-wrap gap-3 text-xs">
        {LEGEND.map(([label, key]) => (
          <li key={key} className="flex items-center gap-1.5"><span className={cn("inline-block size-3 rounded-sm", SOURCE_STYLE[key])} aria-hidden />{label}</li>
        ))}
      </ul>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-max border-collapse text-sm">
          <caption className="sr-only">Availability by unit</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 w-36 border-b border-border bg-card p-2 text-left text-xs font-medium text-muted-foreground">Unit</th>
              {days.map((d) => {
                const date = parseISODate(d);
                const weekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
                return <th key={d} scope="col" className={cn("w-16 border-b border-l border-border p-1 text-center text-xs font-medium", weekend && "bg-secondary")}>{DAY[date.getUTCDay()]}<br />{date.getUTCDate()}</th>;
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.unitId}>
                <th scope="row" className="sticky left-0 z-10 border-b border-border bg-card p-2 text-left text-sm font-medium">
                  <span className="block truncate">{r.propertyName}</span>
                  {r.unitName !== "Entire home" && <span className="block truncate text-xs font-normal text-muted-foreground">{r.unitName}</span>}
                </th>
                {r.cells.map((c) => <td key={c.date} className="border-b border-l border-border p-0">{cellView(r, c, canBook)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
