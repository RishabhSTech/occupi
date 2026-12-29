import type { Metadata } from "next";
import { ClosingCta } from "@/components/marketing/closing-cta";
import { Features } from "@/components/marketing/features";
import { PageIntro } from "@/components/marketing/page-intro";

export const metadata: Metadata = { title: "Features | Occupi", description: "One calendar, bookings from email, your own booking site, team access and more." };

export default function FeaturesPage() {
  return (
    <>
      <PageIntro title="What Occupi does" lead="Six things, each built for a host who is usually on a phone. Every page also says what it does not do yet." />
      <Features heading="Pick one to read more" />
      <ClosingCta />
    </>
  );
}
