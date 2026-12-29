import { Ban, CalendarCheck, Copy, KeyRound, LogIn, Mail, NotebookPen, OctagonAlert, RotateCcw, Send, Sun, type LucideIcon } from "lucide-react";
import { OccupiMark } from "@/components/site/occupi-mark";
import { IconDisc, SectionHead } from "./infographics";

const BY_HAND: [string, LucideIcon][] = [
  ["Open the email", Mail],
  ["Copy it to a notebook", NotebookPen],
  ["Log in to Booking.com", LogIn],
  ["Block the dates", Ban],
  ["Log in to Agoda", KeyRound],
  ["Block them again", Copy],
];

const ALSO: [string, LucideIcon][] = [
  ["Cancelled stays free the nights", RotateCcw],
  ["Double bookings get flagged", OctagonAlert],
  ["Past guests book you direct", Send],
  ["Arrivals wait on one screen", Sun],
];

export function Compare() {
  return (
    <section aria-labelledby="cmp-title" className="bg-mist">
      <div className="wrap py-16 sm:py-24">
        <SectionHead id="cmp-title" title="One new booking, two ways" />

        <div className="mt-10 rounded-3xl border border-border bg-white p-5 sm:p-8">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-xl">By hand</h3>
            <p className="font-semibold text-muted-foreground"><span className="font-heading text-4xl font-bold text-ink">6</span> chores</p>
          </div>
          <ol className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
            {BY_HAND.map(([label, Icon], i) => (
              <li key={label} className="relative flex flex-col items-center gap-3 text-center">
                {i < BY_HAND.length - 1 && <span aria-hidden className="absolute top-7 left-[calc(50%+2.25rem)] hidden w-[calc(100%-3.75rem)] border-t-2 border-dashed border-input lg:block" />}
                <span aria-hidden className="grid size-14 place-items-center rounded-full border-2 border-dashed border-input text-muted-foreground"><Icon className="size-6" /></span>
                <span className="text-sm leading-snug font-medium">{label}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-4 rounded-3xl bg-deep p-5 text-white sm:p-8">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-xl">With Occupi</h3>
            <p className="font-semibold text-white/75"><span className="font-heading text-4xl font-bold text-marigold">0</span> chores</p>
          </div>
          <div className="mt-6 flex items-center [&>span]:max-w-24">
            <span className="flex flex-col items-center gap-2 text-center text-sm font-medium"><IconDisc icon={Mail} tone="airbnb" />Email arrives</span>
            <span aria-hidden className="mx-1 mb-7 h-2.5 min-w-4 flex-1 rounded-full bg-direct sm:mx-2" />
            <span className="flex flex-col items-center gap-2 text-center text-sm font-medium"><span className="grid size-20 place-items-center rounded-full bg-white"><OccupiMark className="size-12" /></span>Occupi reads it</span>
            <span aria-hidden className="mx-1 mb-7 h-2.5 min-w-4 flex-1 rounded-full bg-direct sm:mx-2" />
            <span className="flex flex-col items-center gap-2 text-center text-sm font-medium"><IconDisc icon={CalendarCheck} tone="sun" />Calendar filled</span>
          </div>
          <p className="mt-5 text-center text-sm text-white/65">Set up once. Other sites close the dates when they next read your calendar link.</p>
        </div>

        <ul aria-label="Also handled" className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {ALSO.map(([label, icon]) => (
            <li key={label} className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-white p-5 text-center">
              <IconDisc icon={icon} />
              <span className="leading-snug font-semibold">{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
