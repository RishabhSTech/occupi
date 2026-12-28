import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import type { Stay } from "@/lib/dashboard/today";

export const SOURCE_LABEL: Record<Stay["source"], string> = { DIRECT: "Direct", AIRBNB: "Airbnb", BOOKING_COM: "Booking.com", AGODA: "Agoda", OTHER: "Other" };

export function TodayList({ title, stays, empty }: { title: string; stays: Stay[]; empty: { message: string; href: string; label: string } }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="text-base font-semibold">{title}</h2>
      {stays.length === 0 ? (
        <EmptyState message={empty.message} action={{ href: empty.href, label: empty.label }} />
      ) : (
        <ul className="flex flex-col gap-2">
          {stays.map((s) => (
            <li key={s.reservationId}>
              <Link href={`/admin/reservations/${s.reservationId}`} className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 hover:bg-muted">
                <span>
                  <span className="block font-medium">{s.guestName}</span>
                  <span className="block text-sm text-muted-foreground">{s.propertyName} · {s.checkIn} to {s.checkOut} · {s.guests} guest{s.guests === 1 ? "" : "s"}</span>
                </span>
                <Badge tone={s.source === "DIRECT" ? "success" : "info"}>{SOURCE_LABEL[s.source]}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
