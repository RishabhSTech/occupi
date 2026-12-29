import { Check, Copy } from "lucide-react";
import { SourceLegend, StayTimeline } from "@/components/stay-timeline";
import { cn } from "@/lib/utils";
import { sampleDays, sampleRows, STANDING_STAYS, type SampleStay } from "./sample";

/* Still pictures of the host screens, drawn with the same parts the app uses and filled with sample data. */

const BUSY: SampleStay[] = [
  ...STANDING_STAYS,
  { id: "a", home: "palm", from: 1, nights: 3, source: "AIRBNB", guest: "Asha" },
  { id: "b", home: "deodar", from: 0, nights: 2, source: "BOOKING_COM", guest: "Rahul" },
  { id: "c", home: "lake", from: 4, nights: 4, source: "AGODA", guest: "Meera" },
];

export function ScreenFrame({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-border bg-white shadow-[0_30px_60px_-35px_rgba(8,58,43,0.45)]", className)}>
      <div className="flex items-center justify-between border-b border-border bg-mist px-4 py-2.5">
        <p className="font-heading font-semibold">{title}</p>
        <p className="text-xs text-muted-foreground">Sample data</p>
      </div>
      {children}
    </div>
  );
}

export function CalendarScreen({ nights = 10 }: { nights?: number }) {
  const days = sampleDays(nights);
  return (
    <ScreenFrame title="Calendar">
      <StayTimeline compact caption="Sample calendar" rowHeader="Home" days={days} rows={sampleRows(days, BUSY)} />
      <SourceLegend className="px-4 py-3" />
    </ScreenFrame>
  );
}

function StayLine({ guest, home, dates, source, tone }: { guest: string; home: string; dates: string; source: string; tone: string }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span aria-hidden className={cn("h-9 w-1.5 rounded-full", tone)} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{guest}</span>
        <span className="block truncate text-sm text-muted-foreground">{home}, {dates}</span>
      </span>
      <span className="text-sm font-medium">{source}</span>
    </li>
  );
}

export function TodayScreen() {
  const week = [3, 4, 3, 2, 2, 1, 1];
  const names = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
  return (
    <ScreenFrame title="Today, Saturday 9 January">
      <div className="grid gap-5 p-4 sm:grid-cols-2">
        <div>
          <h3 className="text-base">Arriving</h3>
          <ul className="divide-y divide-border">
            <StayLine guest="Asha, 2 guests" home="Palm Court" dates="3 nights" source="Airbnb" tone="bg-airbnb" />
          </ul>
          <h3 className="mt-3 text-base">Staying</h3>
          <ul className="divide-y divide-border">
            <StayLine guest="Rahul, 4 guests" home="Deodar Cottage" dates="leaves tomorrow" source="Booking.com" tone="bg-booking" />
            <StayLine guest="Vikram, 1 guest" home="Lake Room" dates="leaves tomorrow" source="Direct" tone="bg-direct" />
          </ul>
        </div>
        <div>
          <h3 className="text-base">The next seven nights</h3>
          <ol className="mt-2 flex h-32 items-end gap-2">
            {week.map((booked, i) => (
              <li key={names[i]} className="flex h-full flex-1 flex-col justify-end text-center text-xs">
                <span className="tabular-nums">{booked}/4</span>
                <span aria-hidden className="mt-1 block rounded-md bg-direct" style={{ height: `${booked * 19}%` }} />
                <span className="mt-1 text-muted-foreground">{names[i]}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 rounded-xl bg-[#fdf0c9] p-3 text-sm font-medium">1 new request from your booking site: Meera, Lake Room.</p>
        </div>
      </div>
    </ScreenFrame>
  );
}

export function LinksScreen() {
  const links = [
    { site: "Airbnb", tone: "bg-airbnb", status: "Read 12 minutes ago" },
    { site: "Booking.com", tone: "bg-booking", status: "Read 8 minutes ago" },
    { site: "Agoda", tone: "bg-agoda", status: "Read 15 minutes ago" },
  ];
  return (
    <ScreenFrame title="Calendar links for Palm Court">
      <ul className="divide-y divide-border px-4">
        {links.map((l) => (
          <li key={l.site} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
            <span aria-hidden className={cn("size-3 rounded-full", l.tone)} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{l.site}</span>
              <span className="flex items-center gap-1 text-sm text-muted-foreground">
                <Check className="size-3.5 text-primary" aria-hidden /> {l.status}
              </span>
            </span>
            <span className="btn btn-secondary btn-sm">
              <Copy className="size-3.5" aria-hidden /> Copy your link
            </span>
          </li>
        ))}
      </ul>
    </ScreenFrame>
  );
}

export function ReviewScreen() {
  const rows = [
    { subject: "Booking confirmed: Asha, 9 to 12 Jan", outcome: "Added to the calendar", tone: "text-primary" },
    { subject: "New booking: Rahul, 2 nights", outcome: "Added to the calendar", tone: "text-primary" },
    { subject: "Meera sent you a message", outcome: "Needs a look: answer it in the Airbnb app", tone: "text-[#8a5a00]" },
    { subject: "Reservation cancelled: Asha", outcome: "Nights reopened", tone: "text-primary" },
  ];
  return (
    <ScreenFrame title="Booking emails">
      <ul className="divide-y divide-border px-4">
        {rows.map((r) => (
          <li key={r.subject} className="py-3">
            <p className="font-semibold">{r.subject}</p>
            <p className={cn("text-sm font-medium", r.tone)}>{r.outcome}</p>
          </li>
        ))}
      </ul>
    </ScreenFrame>
  );
}

export function BookingFormScreen() {
  const field = "rounded-[10px] border border-input px-3 py-2";
  return (
    <ScreenFrame title="Add a booking">
      <div className="grid grid-cols-2 gap-3 p-4 text-sm">
        <p className={cn(field, "col-span-2")}>Deodar Cottage</p>
        <p className={field}><span className="block text-xs text-muted-foreground">Check-in</span>22 Jan</p>
        <p className={field}><span className="block text-xs text-muted-foreground">Check-out</span>25 Jan</p>
        <p className={cn(field, "col-span-2")}><span className="block text-xs text-muted-foreground">Guest</span>Sunil, phoned this morning</p>
        <div className="col-span-2 rounded-[10px] bg-mist p-3">
          <p className="flex justify-between"><span>3 nights</span><span className="tabular-nums">₹12,600</span></p>
          <p className="flex justify-between"><span>Cleaning</span><span className="tabular-nums">₹600</span></p>
          <p className="mt-1 flex justify-between border-t border-border pt-1 font-semibold"><span>Total before tax</span><span className="tabular-nums">₹13,200</span></p>
        </div>
        <span className="btn btn-primary col-span-2">Create booking</span>
      </div>
    </ScreenFrame>
  );
}
