import { CalendarDays, Globe, Lock, Mail, Phone, Sun } from "lucide-react";
import Link from "next/link";
import { PRIMARY_CTA, SECONDARY_CTA } from "./cta";
import { Hub, type Node } from "./infographics";

export const HUB_IN: Node[] = [
  { label: "Airbnb", icon: Mail, tone: "airbnb" },
  { label: "Booking.com", icon: Mail, tone: "booking" },
  { label: "Agoda", icon: Mail, tone: "agoda" },
  { label: "Phone and walk-in", icon: Phone, tone: "direct" },
];
export const HUB_OUT: Node[] = [
  { label: "One calendar", icon: CalendarDays, tone: "deep" },
  { label: "Your booking site", icon: Globe, tone: "sun" },
  { label: "Today's arrivals", icon: Sun, tone: "soft" },
  { label: "Dates closed", icon: Lock, tone: "soft" },
];

export function Hero() {
  return (
    <section className="overflow-hidden bg-mist">
      <div className="wrap pt-12 pb-14 text-center sm:pt-16 sm:pb-20">
        <h1 className="mx-auto max-w-[16ch] text-[2.75rem] leading-[1.02] sm:text-6xl lg:text-[4.5rem]">Every booking lands on one calendar.</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg sm:text-xl">Read from your email. Shown on your own booking site. 0% commission.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/signin" className={PRIMARY_CTA}>Start free</Link>
          <Link href="#demo" className={SECONDARY_CTA}>Watch it work</Link>
        </div>
        <div className="mt-10 text-left sm:mt-14">
          <Hub inputs={HUB_IN} outputs={HUB_OUT} label="Booking emails from Airbnb, Booking.com and Agoda, plus phone and walk-in bookings you add, go into Occupi. Out come one calendar, your booking site, today's arrivals and closed dates on your calendar links." />
        </div>
      </div>
    </section>
  );
}
