import Link from "next/link";
import type { Cell } from "@/lib/dashboard/calendar-grid";
import { parseISODate } from "@/lib/dates";
import { cn } from "@/lib/utils";

/* The calendar the whole product turns on: one row per home or room, one column per night.
   The host calendar renders it with links; the marketing pages render the same thing with sample data. */

export type TimelineRow = { id: string; name: string; sub?: string; cells: Cell[] };

const HATCH = "[background-image:repeating-linear-gradient(135deg,transparent,transparent_4px,rgba(13,26,58,.14)_4px,rgba(13,26,58,.14)_6px)]";

export const SOURCE_BAR: Record<string, string> = {
  DIRECT: "bg-direct text-white",
  AIRBNB: "bg-airbnb text-white",
  BOOKING_COM: "bg-booking text-white",
  AGODA: "bg-agoda text-white",
  OTHER: "bg-other text-white",
  ICAL: cn("bg-[#dfe5f2] text-ink", HATCH),
};

const LEGEND: [string, string][] = [["Direct", "DIRECT"], ["Airbnb", "AIRBNB"], ["Booking.com", "BOOKING_COM"], ["Agoda", "AGODA"], ["Other", "OTHER"], ["Closed by a linked calendar", "ICAL"]];

export function SourceLegend({ sources, className }: { sources?: string[]; className?: string }) {
  return (
    <ul aria-label="Colour key" className={cn("flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground", className)}>
      {LEGEND.filter(([, key]) => !sources || sources.includes(key)).map(([label, key]) => (
        <li key={key} className="flex items-center gap-1.5">
          <span aria-hidden className={cn("inline-block size-3 rounded-[3px]", SOURCE_BAR[key])} />
          {label}
        </li>
      ))}
    </ul>
  );
}

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const isWeekend = (date: Date) => date.getUTCDay() === 0 || date.getUTCDay() === 6;

type Run = { cell: Cell; span: number };

/** Joins the nights of one stay (or one block) into a single bar. */
function runs(cells: Cell[]): Run[] {
  const out: Run[] = [];
  for (const cell of cells) {
    const last = out[out.length - 1];
    const same =
      last && cell.state !== "FREE" && last.cell.state === cell.state &&
      last.cell.reservationId === cell.reservationId && last.cell.source === cell.source && last.cell.label === cell.label;
    if (same) last.span += 1;
    else out.push({ cell, span: 1 });
  }
  return out;
}

const price = (value?: number) => (value != null ? `${Math.round(value / 100) / 10}k` : "");

export function StayTimeline({
  days,
  rows,
  caption,
  rowHeader,
  hrefFor,
  freshIds,
  compact,
}: {
  days: string[];
  rows: TimelineRow[];
  caption: string;
  rowHeader: string;
  hrefFor?: (row: TimelineRow, cell: Cell) => string | undefined;
  /** Stays to animate in (marketing demo only). */
  freshIds?: Set<string>;
  compact?: boolean;
}) {
  const name = compact ? "w-24 sm:w-36" : "w-32 sm:w-44";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={cn("sticky left-0 z-10 border-b border-border bg-card px-3 py-2 text-left text-xs font-medium text-muted-foreground", name)}>
              {rowHeader}
            </th>
            {days.map((d) => {
              const date = parseISODate(d);
              return (
                <th key={d} scope="col" className={cn("border-b border-l border-border px-0.5 py-1.5 text-center text-xs font-medium text-muted-foreground", compact ? "w-11 min-w-11" : "w-14 min-w-14", isWeekend(date) && "bg-mist")}>
                  {DAY[date.getUTCDay()]}
                  <span className="block text-sm font-semibold text-foreground tabular-nums">{date.getUTCDate()}</span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row" className={cn("sticky left-0 z-10 border-b border-border bg-card px-3 py-2 text-left text-sm font-semibold", name)}>
                <span className={cn("block truncate", compact ? "max-w-18 sm:max-w-30" : "max-w-26 sm:max-w-38")}>{r.name}</span>
                {r.sub && <span className="block truncate text-xs font-normal text-muted-foreground">{r.sub}</span>}
              </th>
              {runs(r.cells).map(({ cell, span }) => {
                const href = hrefFor?.(r, cell);
                const weekend = isWeekend(parseISODate(cell.date));
                if (cell.state === "FREE") {
                  const body = <span className="flex h-12 items-center justify-center text-[11px] text-muted-foreground tabular-nums">{price(cell.price)}</span>;
                  return (
                    <td key={cell.date} className={cn("border-b border-l border-border p-0", weekend && "bg-mist/60")}>
                      {href ? <Link href={href} aria-label={`Free ${cell.date}, add a booking`} className="block hover:bg-accent">{body}</Link> : body}
                    </td>
                  );
                }
                const source = cell.state === "BOOKED" ? (cell.source ?? "OTHER") : cell.source === "ICAL" ? "ICAL" : "BLOCK";
                const text = source === "ICAL" ? "Closed" : (cell.label ?? "Blocked");
                const bar = (
                  <span
                    className={cn(
                      "flex h-9 items-center overflow-hidden rounded-lg px-2 text-xs font-semibold whitespace-nowrap",
                      SOURCE_BAR[source] ?? cn("bg-[#d5dcec] text-ink", HATCH),
                      cell.reservationId && freshIds?.has(cell.reservationId) && "stay-in",
                    )}
                    title={cell.label}
                  >
                    {text}
                  </span>
                );
                return (
                  <td key={cell.date} colSpan={span} className="max-w-0 border-b border-l border-border px-0.5">
                    {href ? <Link href={href} aria-label={`${cell.label ?? "Stay"}, booked from ${cell.date}`} className="block">{bar}</Link> : bar}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
