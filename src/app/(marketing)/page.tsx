import type { Metadata } from "next";
import { ClosingCta } from "@/components/marketing/closing-cta";
import { Compare } from "@/components/marketing/compare";
import { Faq } from "@/components/marketing/faq";
import { Features } from "@/components/marketing/features";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { Plans } from "@/components/marketing/plans";
import { SavingsCalculator } from "@/components/marketing/savings-calculator";
import { foundingSeatsLeft } from "@/lib/platform/founding";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Occupi: one calendar and your own booking site for your stays",
  description: "Bookings from your email land on one calendar, and your stay gets a booking site with 0% commission.",
  openGraph: { title: "Occupi", description: "Your bookings on one calendar. Your guests on your own site." },
};

export default async function HomePage() {
  const seats = await foundingSeatsLeft().then((s) => s.left).catch(() => null);
  return (
    <>
      <Hero seatsLeft={seats} />
      <HowItWorks />
      <Compare />
      <Features />
      <SavingsCalculator />
      <Plans seatsLeft={seats} />
      <Faq />
      <ClosingCta />
    </>
  );
}
