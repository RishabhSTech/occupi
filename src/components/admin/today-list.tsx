import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { SOURCE_BAR } from "@/components/stay-timeline";
import type { Stay } from "@/lib/dashboard/today";
import { formatDateShort } from "@/lib/format";
import { cn } from "@/lib/utils";

export const SOURCE_LABEL: Record<Stay["source"], string> = { DIRECT: "Direct", AIRBNB: "Airbnb", BOOKING_COM: "Booking.com", AGODA: "Agoda", OTHER: "Other" };

export function SourceTag({ source }: { source: Stay["source"] }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap">
      <span aria-hidden className={cn("size-2.5 rounded-[3px]", SOURCE_BAR[source])} />
      {SOURCE_LABEL[source]}
    </span>
  );
}

export function TodayList({ title, stays, empty }: { title: string; stays: Stay[]; empty: { message: string; href: string; label: string } }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-2">
      <h2>{title}</h2>
      {stays.length === 0 ? (
        <EmptyState message={empty.message} action={{ href: empty.href, label: empty.label }} />
      ) : (
        <div className="panel overflow-x-auto">
          <table className="table">
            <thead>
              <tr><th scope="col">Guest</th><th scope="col">Home</th><th scope="col">Stay</th><th scope="col">Source</th></tr>
            </thead>
            <tbody>
              {stays.map((s) => (
                <tr key={s.reservationId}>
                  <td><Link href={`/admin/reservations/${s.reservationId}`} className="font-semibold text-primary hover:underline">{s.guestName}</Link><span className="block text-xs text-muted-foreground">{s.guests} guest{s.guests === 1 ? "" : "s"}</span></td>
                  <td>{s.propertyName}</td>
                  <td className="whitespace-nowrap tabular-nums">{formatDateShort(s.checkIn)} to {formatDateShort(s.checkOut)}</td>
                  <td><SourceTag source={s.source} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
