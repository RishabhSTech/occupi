import Link from "next/link";
import { PRIMARY_CTA, SECONDARY_CTA } from "./cta";
import { InboxDemo } from "./inbox-demo";

export function Hero() {
  return (
    <section className="bg-mist">
      <div className="wrap pt-12 sm:pt-16">
        <div className="grid items-end gap-8 lg:grid-cols-[1.25fr_1fr]">
          <h1 className="max-w-[14ch] text-[2.75rem] leading-[1.02] sm:text-6xl lg:text-[4.5rem]">Stop copying bookings into your calendar.</h1>
          <div className="lg:pb-2">
            <p className="max-w-xl text-lg leading-relaxed sm:text-xl">
              Occupi reads the confirmation emails Airbnb, Booking.com and Agoda already send you, puts each stay on one calendar, and gives your homestay its own booking website with 0% commission.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/signin" className={PRIMARY_CTA}>Start free</Link>
              <Link href="#demo" className={SECONDARY_CTA}>Try the calendar</Link>
            </div>
            <p className="mt-3 text-muted-foreground">Free for one property. No card needed.</p>
          </div>
        </div>
      </div>
      <div id="demo" className="wrap scroll-mt-24 pt-10 pb-14 sm:pb-20">
        <InboxDemo />
      </div>
    </section>
  );
}
