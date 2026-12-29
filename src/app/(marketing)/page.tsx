import type { Metadata } from "next";
import { BookingSiteDemo } from "@/components/marketing/booking-site-demo";
import { Compare } from "@/components/marketing/compare";
import { DemoSection } from "@/components/marketing/demo-section";
import { Faq, GENERAL_QUESTIONS } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { Plans } from "@/components/marketing/plans";
import { Jobs } from "@/components/marketing/jobs";
import { SavingsCalculator } from "@/components/marketing/savings-calculator";
import { Story } from "@/components/marketing/story";
import { foundingSeatsLeft } from "@/lib/platform/founding";

export const revalidate = 60;
export const metadata: Metadata = {
  title: { absolute: "Occupi: bookings from your email, one calendar, your own booking site" },
  description: "Occupi reads Airbnb, Booking.com and Agoda confirmation emails into one calendar and gives your homestay a booking site with 0% commission. Free for one property.",
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const seats = await foundingSeatsLeft().then((s) => s.left).catch(() => null);
  return (
    <>
      <Hero />
      <DemoSection />
      <Compare />
      <Jobs />
      <section aria-label="Booking website" className="border-y border-border">
        <div className="wrap py-16 sm:py-24">
          <BookingSiteDemo />
        </div>
      </section>
      <HowItWorks />
      <SavingsCalculator />
      <Story />
      <Plans seatsLeft={seats} />
      <Faq questions={GENERAL_QUESTIONS.slice(0, 5)} />
      <FinalCta />
    </>
  );
}
