import { ArrowRight, Mail, Phone, Plus, RefreshCw } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { OccupiMark } from "@/components/site/occupi-mark";
import { cn } from "@/lib/utils";
import { SectionHead } from "./infographics";

/* Small drawings, one per job. They are decoration: the tile's words carry the meaning. */

function MiniCalendar() {
  const rows = [
    [["col-start-1 col-span-3", "bg-airbnb"], ["col-start-5 col-span-3", "bg-direct"]],
    [["col-start-2 col-span-4", "bg-booking"], ["col-start-7 col-span-2", "bg-agoda"]],
    [["col-start-1 col-span-2", "bg-direct"], ["col-start-4 col-span-4", "bg-airbnb"]],
  ];
  return (
    <div className="w-full max-w-md space-y-2.5">
      {rows.map((bars, i) => (
        <div key={i} className="relative grid h-9 grid-cols-8 gap-1 rounded-lg bg-white">
          {bars.map(([place, tone]) => <span key={place} className={cn("row-start-1 rounded-lg", place, tone)} />)}
        </div>
      ))}
    </div>
  );
}

function MailToStay() {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-16 place-items-center rounded-2xl bg-white text-airbnb"><Mail className="size-8" /></span>
      <ArrowRight className="size-6 text-primary" />
      <span className="flex h-16 w-24 flex-col justify-center gap-1.5 rounded-2xl bg-white px-3">
        <span className="h-3 rounded bg-airbnb" />
        <span className="h-3 w-2/3 rounded bg-sky" />
      </span>
    </div>
  );
}

function SyncLoop() {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-16 place-items-center rounded-full bg-white"><OccupiMark className="size-10" /></span>
      <RefreshCw className="size-9 text-primary" />
      <span className="grid grid-cols-2 gap-1.5">
        {["bg-airbnb", "bg-booking", "bg-agoda", "bg-other"].map((t) => <span key={t} className={cn("size-7 rounded-full", t)} />)}
      </span>
    </div>
  );
}

function MiniSite() {
  return (
    <div className="flex items-end gap-3">
      <span className="flex h-32 w-20 flex-col overflow-hidden rounded-2xl border-4 border-ink bg-white">
        <span className="h-12 bg-sky" />
        <span className="m-1.5 h-2 rounded bg-ink/70" />
        <span className="mx-1.5 h-2 w-2/3 rounded bg-sky" />
        <span className="mx-1.5 mt-auto mb-1.5 h-5 rounded-md bg-direct" />
      </span>
      <span className="rounded-2xl bg-marigold px-4 py-2 font-heading text-3xl font-bold text-ink">0%</span>
    </div>
  );
}

function CallToCalendar() {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-16 place-items-center rounded-full bg-white text-primary"><Phone className="size-7" /></span>
      <ArrowRight className="size-6 text-primary" />
      <span className="grid size-16 place-items-center rounded-2xl border-[3px] border-dashed border-direct bg-white text-primary"><Plus className="size-8" /></span>
    </div>
  );
}

const JOBS: { slug: string; title: string; line: string; art: ReactNode; wide?: boolean }[] = [
  { slug: "calendar", title: "See every night", line: "Each stay wears its source colour.", art: <MiniCalendar />, wide: true },
  { slug: "email-bookings", title: "Read booking emails", line: "New, changed and cancelled.", art: <MailToStay /> },
  { slug: "calendar-sync", title: "Close sold dates", line: "Calendar links, both ways.", art: <SyncLoop /> },
  { slug: "booking-website", title: "Take direct bookings", line: "Your name, no commission.", art: <MiniSite /> },
  { slug: "walk-in-bookings", title: "Add phone guests", line: "Price worked out as you talk.", art: <CallToCalendar /> },
];

export function Jobs() {
  return (
    <section aria-labelledby="jobs-title" className="wrap py-16 sm:py-24">
      <SectionHead id="jobs-title" title="Five arms, five jobs" />
      <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        {JOBS.map((j) => (
          <li key={j.slug} className={cn(j.wide ? "lg:col-span-4" : "lg:col-span-2")}>
            <Link href={`/features/${j.slug}`} className="group flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-white transition-colors hover:border-primary">
              <span aria-hidden className="grid h-44 place-items-center bg-mist px-5">{j.art}</span>
              <span className="flex items-end justify-between gap-3 p-5">
                <span>
                  <span className="block font-heading text-xl font-semibold">{j.title}</span>
                  <span className="block text-muted-foreground">{j.line}</span>
                </span>
                <ArrowRight className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-1" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
