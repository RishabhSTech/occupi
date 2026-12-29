import type { Metadata } from "next";
import { ClosingCta } from "@/components/marketing/closing-cta";
import { PageIntro } from "@/components/marketing/page-intro";
import { Faq } from "@/components/marketing/faq";
import { Plans } from "@/components/marketing/plans";
import { foundingSeatsLeft } from "@/lib/platform/founding";

export const revalidate = 60;
export const metadata: Metadata = { title: "Pricing | Occupi", description: "One monthly price for each live property. 0% commission on direct bookings." };

export default async function PricingPage() {
  const seats = await foundingSeatsLeft().then((s) => s.left).catch(() => null);
  return (
    <>
      <PageIntro title="Pricing" lead="Pay for each property you put live." />
      <Plans seatsLeft={seats} />
      <Faq />
      <ClosingCta />
    </>
  );
}
