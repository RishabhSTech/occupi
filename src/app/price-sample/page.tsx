// Sample screen with made-up homes and bookings, to look at before price suggestions go live. Never merge this.
import type { Metadata } from "next";
import { PageHeader } from "@/bo/components/admin/page-header";
import { PriceSuggestions } from "@/bo/components/admin/price-suggestions";
import { StatementTabs } from "@/bo/components/admin/statement-tabs";
import { HOLIDAYS } from "@/lib/pricing/holidays";
import { SUGGEST_NIGHTS, suggestPrices } from "@/lib/pricing/suggest";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const date = (offset: number) => new Date(Date.UTC(2027, 0, 2 + offset)).toISOString().slice(0, 10);

function sample(propertyId: string, name: string, base: number, booked: number[]) {
  const nights = Array.from({ length: SUGGEST_NIGHTS }, (_, i) => {
    const weekend = [5, 6].includes(new Date(date(i)).getUTCDay());
    return { date: date(i), price: weekend ? Math.round(base * 1.2) : base, rules: [], typed: false };
  });
  return {
    propertyId,
    name,
    lowest: Math.round(base * 0.8),
    lowestIsTheirs: false,
    suggestions: suggestPrices({
      today: date(0),
      nights,
      occupied: new Set(booked.map(date)),
      holidays: HOLIDAYS,
      ruled: new Set<string>(),
      lowest: base * 0.8,
      highest: null,
      skipped: new Map(),
    }),
  };
}

export default function PriceSamplePage() {
  const homes = [
    sample("a", "Sample Villa", 5000, [1, 2, 7, 9, 13, 14, 16, 17, 18, 19, 40, 41]),
    sample("b", "Sample Studio", 2500, [0, 3, 4, 5, 6, 21, 22]),
  ];
  return (
    <main className="admin-app min-h-svh px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <p className="mb-4 text-sm text-muted-foreground">Sample with made-up homes and bookings.</p>
        <PageHeader title="Pricing" description="Suggested prices with their reasons, and the rates and rules you set yourself." />
        <div className="mt-6">
          <StatementTabs
            label="Pricing"
            tabs={[
              { id: "suggested", label: "Suggested prices", content: <PriceSuggestions homes={homes} holidays={HOLIDAYS.map((h) => ({ ...h, on: true }))} /> },
              { id: "yours", label: "Your prices", content: <p className="py-4 text-sm text-muted-foreground">The prices and rules screen as it is today.</p> },
            ]}
          />
        </div>
      </div>
    </main>
  );
}
