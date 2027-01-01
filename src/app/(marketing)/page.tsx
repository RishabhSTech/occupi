import type { Metadata } from "next";
import { CalendarShowcase } from "@/components/marketing/calendar-showcase";
import { Compare } from "@/components/marketing/compare";
import { Designed } from "@/components/marketing/designed";
import { Faq, GENERAL_QUESTIONS } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { Hero } from "@/components/marketing/hero";
import { PictureCards } from "@/components/marketing/picture-cards";
import { Plans } from "@/components/marketing/plans";
import { SavingsCalculator } from "@/components/marketing/savings-calculator";
import { Story } from "@/components/marketing/story";
import { Support } from "@/components/marketing/support";
import { BookingSiteDemo } from "@/components/marketing/booking-site-demo";
import { DIRECT_PRICE_PAISE, rupees } from "@/lib/billing/plans";

export const metadata: Metadata = {
  title: { absolute: "Occupi: booking calendar and website for homestays and villas" },
  description: `One calendar and a booking site with 0% commission for your homestay; Pro also reads your Airbnb, Booking.com and Agoda emails. First property free for a month, then from ${rupees(DIRECT_PRICE_PAISE)} plus GST per live property a month.`,
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <Hero />
      <CalendarShowcase />
      <Compare />
      <Designed />
      <PictureCards />
      <section aria-label="Booking website" className="wrap py-16 sm:py-24">
        <BookingSiteDemo />
      </section>
      <SavingsCalculator />
      <Plans />
      <Support />
      <Story />
      <Faq questions={GENERAL_QUESTIONS.slice(0, 6)} />
      <FinalCta />
    </>
  );
}
