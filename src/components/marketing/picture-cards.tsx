import { Check, Clock, IndianRupee, MessageCircle, QrCode } from "lucide-react";
import Link from "next/link";
import { OccupiMark } from "@/components/site/occupi-mark";
import { PRIMARY_CTA } from "./cta";
import { ChannelMark, HomeScene, type Channel } from "./kit";

const CHIP = "absolute flex items-center gap-2 rounded-full bg-white py-1.5 pr-3 pl-1.5 text-sm font-semibold shadow-lg";

function Synced({ channel, label, className }: { channel: Channel; label: string; className: string }) {
  return (
    <span className={`${CHIP} ${className}`}>
      <ChannelMark channel={channel} className="size-7 !rounded-full" />
      {label}
      <span className="grid size-4 place-items-center rounded-full bg-[#178a4c] text-white"><Check className="size-3" /></span>
    </span>
  );
}

const NOTE = "absolute flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold shadow-lg";

export function PictureCards() {
  const cards = [
    {
      title: "Stop copying bookings",
      body: "Your calendar links pass booked dates on. On Pro, Airbnb, Booking.com and Agoda emails also land on your calendar.",
      art: (
        <>
          <HomeScene kind="beach" className="h-full w-full" />
          <Synced channel="airbnb" label="Airbnb" className="top-4 left-4" />
          <Synced channel="booking" label="Booking.com" className="top-4 right-4" />
          <Synced channel="agoda" label="Agoda" className="bottom-4 left-4" />
          <Synced channel="site" label="Your site" className="right-4 bottom-4" />
          <span className="absolute top-1/2 left-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl bg-white shadow-xl"><OccupiMark className="size-11" /></span>
        </>
      ),
    },
    {
      title: "Run the day from your phone",
      body: "Arrivals, departures, walk-ins and new requests from your own site, on one screen.",
      art: (
        <>
          <HomeScene kind="hills" className="h-full w-full" />
          <span className={`${NOTE} top-5 left-5`}><Clock className="size-4 text-direct" />Asha arrives 2 pm</span>
          <span className={`${NOTE} top-20 right-4`}><MessageCircle className="size-4 text-[#178a4c]" />WhatsApp guest</span>
          <span className={`${NOTE} bottom-16 left-4`}><QrCode className="size-4 text-ink" />Desk QR code</span>
          <span className={`${NOTE} right-5 bottom-4`}><Check className="size-4 text-direct" />Dates closed</span>
        </>
      ),
    },
    {
      title: "Keep more of each direct stay",
      body: "Send past guests your own link. No commission is taken on what they pay you.",
      art: (
        <>
          <HomeScene kind="lake" className="h-full w-full" />
          <span className="absolute right-4 bottom-4 left-1/4 rounded-2xl bg-white p-4 shadow-xl">
            <span className="block text-xs text-muted-foreground">Direct request, 2 nights</span>
            <span className="flex items-baseline justify-between"><b className="text-3xl">₹13,000</b><span className="flex items-center gap-1 text-sm font-bold text-[#178a4c]"><IndianRupee className="size-3.5" />0 fee</span></span>
            <span className="mt-2 flex h-10 items-end gap-1.5">
              {[35, 55, 45, 70, 62, 90, 100].map((h, i) => <span key={i} className={`flex-1 rounded ${i > 4 ? "bg-direct" : "bg-sky"}`} style={{ height: `${h}%` }} />)}
            </span>
          </span>
        </>
      ),
    },
  ];
  return (
    <section aria-labelledby="cards-title" className="bg-tint">
      <div className="wrap pb-16 sm:pb-24">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="eyebrow">Everything you need</p>
            <h2 id="cards-title" className="mt-3 max-w-2xl text-[2rem] sm:text-5xl">One app for every booking <span className="accent">and every guest</span></h2>
          </div>
          <Link href="/signin" className={PRIMARY_CTA}>Get started</Link>
        </div>
        <ul className="mt-10 grid gap-5 lg:grid-cols-3">
          {cards.map((c) => (
            <li key={c.title} className="card overflow-hidden">
              <div aria-hidden className="relative h-60">{c.art}</div>
              <div className="p-6">
                <h3 className="text-xl">{c.title}</h3>
                <p className="mt-2 text-muted-foreground">{c.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
