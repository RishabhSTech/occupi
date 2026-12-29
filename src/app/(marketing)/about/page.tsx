import type { Metadata } from "next";
import { ClosingCta } from "@/components/marketing/closing-cta";
import { PageIntro } from "@/components/marketing/page-intro";

export const metadata: Metadata = { title: "About | Occupi", description: "Why Occupi exists and how we work." };

const PRINCIPLES: [string, string][] = [
  ["Your guests are yours", "A direct booking is between you and the guest. We take no commission from it."],
  ["Say what it does not do", "Each feature page lists its limits, so you find out before signing up."],
  ["Made for a phone", "Hosts run their day between check-ins, so the screens are built for one hand."],
  ["Your data stays separate", "Every business's records are walled off from every other's in the database."],
];

export default function AboutPage() {
  return (
    <>
      <PageIntro title="Small stays deserve proper tools" lead="Occupi is booking software for homestay and villa hosts in India with one to ten properties: the people who are also the front desk, the accountant and the one who finds the spare key." />
      <section aria-labelledby="how-we" className="mx-auto max-w-4xl px-4 py-16">
        <h2 id="how-we" className="text-3xl">How we build it</h2>
        <ul className="mt-6">
          {PRINCIPLES.map(([t, d]) => (
            <li key={t} className="grid gap-1 border-t border-border py-5 sm:grid-cols-2 sm:gap-8">
              <h3 className="text-lg font-semibold">{t}</h3><p className="text-muted-foreground">{d}</p>
            </li>
          ))}
        </ul>
      </section>
      <ClosingCta />
    </>
  );
}
