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
import { FOUNDING_PRICE_PAISE, PRO_PRICE_PAISE, rupees } from "@/lib/billing/plans";
import { foundingSeatsLeft } from "@/lib/platform/founding";

export const revalidate = 60;
export const metadata: Metadata = {
  title: { absolute: "Occupi: booking calendar and website for homestays and villas" },
  description: `Occupi reads Airbnb, Booking.com and Agoda confirmation emails into one calendar and gives your homestay a booking site with 0% commission. First property free for a month, then ${rupees(PRO_PRICE_PAISE)} plus GST per live property a month.`,
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const seats = await foundingSeatsLeft().then((s) => s.left).catch(() => null);
  const founding = seats ? { price: rupees(FOUNDING_PRICE_PAISE), left: seats } : null;
  return (
    <>
      <Hero founding={founding} />
      <CalendarShowcase />
      <Compare />
      <Designed />
      <PictureCards />
      <section aria-label="Booking website" className="wrap py-16 sm:py-24">
        <BookingSiteDemo />
      </section>
      <SavingsCalculator />
      <Plans seatsLeft={seats} />
      <Support />
      <Story />
      <Faq questions={GENERAL_QUESTIONS.slice(0, 6)} />
      <FinalCta />
    </>
  );
}
