import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";

const STEPS = [
  { title: "Add your homes", body: "Give each home or room a name, a city and a nightly price.", href: "/help/publish-your-property" },
  { title: "Connect your booking inbox", body: "Use an app password for the mailbox that gets your Airbnb, Booking.com and Agoda mail.", href: "/help/connect-booking-email" },
  { title: "Swap calendar links", body: "Paste each site's calendar link into Occupi, and Occupi's link into each site.", href: "/help/sync-calendars" },
];

export function Support() {
  return (
    <section aria-labelledby="setup-title" className="wrap py-16 sm:py-24">
      <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div>
          <p className="eyebrow">Getting started</p>
          <h2 id="setup-title" className="mt-3 text-[2rem] sm:text-5xl">Set up in <span className="accent">three steps</span></h2>
          <div className="mt-8 border-b border-border">
            {STEPS.map((s, i) => (
              <details key={s.title} name="setup" open={i === 0} className="group border-t border-border">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold group-open:text-direct [&::-webkit-details-marker]:hidden">
                  <span><span className="mr-3 text-muted-foreground">{i + 1}.</span>{s.title}</span>
                  <Plus aria-hidden className="size-5 shrink-0 transition-transform group-open:rotate-45" />
                </summary>
                <p className="max-w-lg pb-2 text-muted-foreground">{s.body}</p>
                <Link href={s.href} className="link mb-5 inline-block text-sm">How to do it</Link>
              </details>
            ))}
          </div>
        </div>
        <div className="self-center rounded-[1.75rem] bg-tint p-7 sm:p-10">
          <p className="text-xs font-bold tracking-widest text-direct uppercase">Where to get help</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {["Step-by-step guides", "Founding members: help moving in", "Note from your billing screen"].map((t) => (
              <li key={t} className="rounded-lg border border-border bg-white px-3 py-2 text-sm font-semibold">{t}</li>
            ))}
          </ul>
          <Link href="/help" className="mt-6 inline-flex items-center gap-2 font-bold hover:text-direct">Open the help centre <ArrowRight aria-hidden className="size-4" /></Link>
          <p className="mt-6 text-7xl font-bold tracking-tight text-direct">₹0</p>
          <p className="mt-1 text-muted-foreground">for your first home’s first month.</p>
        </div>
      </div>
    </section>
  );
}
