import type { Metadata } from "next";
import { CalendarDemo } from "@/components/marketing/calendar-demo";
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
  title: "Occupi: run your stays like a big brand",
  description: "Bookings from your email, dates blocked on every channel, your own booking site. Free for one property.",
  openGraph: { title: "Occupi", description: "Run your stays like a big brand." },
};

export default async function HomePage() {
  const seats = await foundingSeatsLeft().then((s) => s.left).catch(() => null);
  return (
    <>
      <Hero />
      <CalendarDemo />
      <HowItWorks />
      <Compare />
      <Features />
      <SavingsCalculator />
      <Plans seatsLeft={seats} />
      <Faq />
    </>
  );
}
