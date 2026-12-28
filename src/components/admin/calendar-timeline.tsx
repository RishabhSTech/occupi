import { SourceLegend, StayTimeline } from "@/components/stay-timeline";
import type { CalendarRow } from "@/lib/dashboard/calendar-grid";
import { addDays, parseISODate, toISODate } from "@/lib/dates";

/** Server-rendered timeline: one row per unit, scrolls sideways on a phone with the unit names pinned. */
export function CalendarTimeline({ days, rows, canBook }: { days: string[]; rows: CalendarRow[]; canBook: boolean }) {
  const byUnit = new Map(rows.map((r) => [r.unitId, r.propertyId]));
  return (
    <div className="flex flex-col gap-3">
      <SourceLegend />
      <div className="panel overflow-hidden">
        <StayTimeline
          caption="Availability by unit"
          rowHeader="Home or room"
          days={days}
          rows={rows.map((r) => ({ id: r.unitId, name: r.propertyName, sub: r.unitName === "Entire home" ? undefined : r.unitName, cells: r.cells }))}
          hrefFor={(row, c) => {
            if (c.state === "BOOKED") return `/admin/reservations/${c.reservationId}`;
            if (c.state === "FREE" && canBook) return `/admin/reservations/new?propertyId=${byUnit.get(row.id)}&checkIn=${c.date}&checkOut=${toISODate(addDays(parseISODate(c.date), 1))}`;
            return undefined;
          }}
        />
      </div>
    </div>
  );
}
