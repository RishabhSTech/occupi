import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PRO_PRICE_PAISE, rupees } from "@/lib/billing/plans";
import { PRIMARY_CTA, SECONDARY_CTA } from "./cta";
import { HeroStage } from "./hero-stage";
import { CHANNEL_NAME, ChannelMark, type Channel } from "./kit";

const SOURCES: Channel[] = ["airbnb", "booking", "agoda", "phone", "site"];

export function Hero({ founding }: { founding?: { price: string; left: number } | null }) {
  return (
    <section className="wash overflow-hidden">
      <div className="wrap grid grid-cols-1 items-center gap-12 pt-10 [&>*]:min-w-0 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:pt-16 lg:pb-24">
        <div>
          <Link href={founding ? "/pricing" : "#pricing"} className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-white py-1.5 pr-4 pl-1.5 text-sm shadow-sm">
            <span className="shrink-0 rounded-full bg-marigold px-2.5 py-1 text-xs font-bold whitespace-nowrap text-ink">{founding ? "Founding 100" : "Price"}</span>
            <span className="truncate">{founding ? <>{founding.price}<span className="hidden sm:inline"> + GST a property</span> · <b>{founding.left} places left</b></> : <>{rupees(PRO_PRICE_PAISE)} + GST<span className="hidden sm:inline"> per live property a month</span></>}</span>
            <ArrowRight className="size-4 shrink-0 text-direct" aria-hidden />
          </Link>
          <h1 className="mt-6 text-[2.75rem] leading-[1.04] sm:text-6xl lg:text-[3.9rem]">
            Booking calendar and website for <span className="accent">homestays and villas</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground sm:text-xl">
            Airbnb, Booking.com, Agoda, walk-ins and your own site, on <b className="font-bold text-direct">one calendar</b>.
          </p>
          <p className="mt-7 text-sm font-semibold text-muted-foreground">Every source in one place</p>
          <ul className="mt-3 flex flex-wrap gap-2.5">
            {SOURCES.map((c) => (
              <li key={c} title={CHANNEL_NAME[c]}>
                <ChannelMark channel={c} className="size-12 shadow-sm" />
                <span className="sr-only">{CHANNEL_NAME[c]}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signin?new=1" className={PRIMARY_CTA}>Get started</Link>
            <Link href="#calendar" className={SECONDARY_CTA}>See the calendar</Link>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">Set up free, pay when you go live. 0% commission on direct bookings.</p>
        </div>
        <HeroStage />
      </div>
    </section>
  );
}
