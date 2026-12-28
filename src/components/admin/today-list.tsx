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
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-xl">{title}</h2>
      {stays.length === 0 ? (
        <EmptyState message={empty.message} action={{ href: empty.href, label: empty.label }} />
      ) : (
        <ul className="panel divide-y divide-border overflow-hidden">
          {stays.map((s) => (
            <li key={s.reservationId}>
              <Link href={`/admin/reservations/${s.reservationId}`} className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 hover:bg-muted">
                <span className="min-w-0">
                  <span className="block text-lg leading-snug font-semibold">{s.guestName}</span>
                  <span className="block text-sm text-muted-foreground">{s.propertyName}, {formatDateShort(s.checkIn)} to {formatDateShort(s.checkOut)}, {s.guests} guest{s.guests === 1 ? "" : "s"}</span>
                </span>
                <SourceTag source={s.source} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
