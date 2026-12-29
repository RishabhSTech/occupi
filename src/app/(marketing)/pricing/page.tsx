import type { Metadata } from "next";
import { Check, IndianRupee, Minus } from "lucide-react";
import { PageHero } from "@/components/marketing/kit";
import { Faq, type Question } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { Plans } from "@/components/marketing/plans";
import { SavingsCalculator } from "@/components/marketing/savings-calculator";
import { FOUNDING_PRICE_PAISE, PLANS, PRO_PRICE_PAISE, rupees, withGst } from "@/lib/billing/plans";
import { foundingSeatsLeft } from "@/lib/platform/founding";

export const revalidate = 60;
export const metadata: Metadata = { title: "Pricing", description: `${rupees(PRO_PRICE_PAISE)} plus GST a month for each live property. Founding hosts pay ${rupees(FOUNDING_PRICE_PAISE)}. 0% commission on direct bookings.`, alternates: { canonical: "/pricing" } };

const f = PLANS.FREE.limits;
const p = PLANS.PRO.limits;
const ROWS: [string, string, string][] = [
  ["Price per property, a month", "₹0", rupees(PRO_PRICE_PAISE)],
  ["Save properties as drafts", "Yes", "Yes"],
  ["Calendar and Today screen", "Yes", "Yes"],
  ["Two-way calendar links", "Yes", "Yes"],
  ["Property shows on your booking site", "No", "Yes"],
  ["Booking emails read per month", String(f.aiEmailsPerMonth), p.aiEmailsPerMonth.toLocaleString("en-IN")],
  ["Commission on direct bookings", "0%", "0%"],
];

const QUESTIONS: Question[] = [
  ["Is GST included?", `No. 18% GST is added: ${rupees(PRO_PRICE_PAISE)} comes to ${rupees(withGst(PRO_PRICE_PAISE))}, and the founding ${rupees(FOUNDING_PRICE_PAISE)} comes to ${rupees(withGst(FOUNDING_PRICE_PAISE))}, for each live property a month. Every payment comes with a GST invoice.`],
  ["What is the founding price?", `The first 100 hosts get 50% off: ${rupees(FOUNDING_PRICE_PAISE)} plus GST for each live property a month, locked for as long as they stay.`],
  ["What counts as a live property?", "One that is showing on your booking site. Drafts and archived properties cost nothing."],
  ["How do I pay?", "Ask from your billing page. Our team confirms your payment, then you can put the property live. There is no online checkout yet."],
  ["What happens if I stop paying?", "Nothing is deleted. Your properties are hidden from your public site, while their calendars and bookings keep working."],
  ["What counts as a booking email?", "One email from Airbnb, Booking.com or Agoda that Occupi reads. The billing page shows how many you have used this month."],
  ["Do you take a cut of direct bookings?", "No."],
];

function Value({ v }: { v: string }) {
  if (v !== "Yes" && v !== "No") return <>{v}</>;
  return (
    <>
      {v === "Yes" ? <span aria-hidden className="grid size-7 place-items-center rounded-full bg-direct text-white"><Check className="size-4" /></span> : <span aria-hidden className="grid size-7 place-items-center rounded-full bg-mist text-muted-foreground"><Minus className="size-4" /></span>}
      <span className="sr-only">{v}</span>
    </>
  );
}

export default async function PricingPage() {
  const seats = await foundingSeatsLeft().then((s) => s.left).catch(() => null);
  return (
    <>
      <PageHero pill="Pricing" icon={<IndianRupee aria-hidden className="size-4" />} title="One price," accent="however many guests" intro="Pay for each property you put live. No share of what guests pay you." primary={null} />
      <Plans seatsLeft={seats} heading={false} />
      <section aria-labelledby="cmp" className="wrap max-w-4xl pb-16">
        <h2 id="cmp" className="text-center text-[2rem] sm:text-[2.75rem]">Before and after <span className="accent">you go live</span></h2>
        <div className="card lift mt-8 overflow-x-auto px-4 py-2 sm:px-8">
          <table className="w-full border-collapse text-left text-sm sm:text-base">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-3 pr-3 font-semibold">What you get</th>
                <th scope="col" className="w-16 py-3 pr-2 font-semibold sm:w-32">Draft</th>
                <th scope="col" className="w-16 py-3 font-semibold text-primary sm:w-32">Live</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([k, a, b]) => (
                <tr key={k} className="border-b border-border">
                  <th scope="row" className="py-3.5 pr-3 font-normal">{k}</th>
                  <td className="py-3.5 tabular-nums"><Value v={a} /></td>
                  <td className="py-3.5 font-semibold tabular-nums"><Value v={b} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Prices exclude GST (18%). The founding price is {rupees(FOUNDING_PRICE_PAISE)}.</p>
      </section>
      <SavingsCalculator />
      <Faq questions={QUESTIONS} title="Pricing" accent="questions" />
      <FinalCta />
    </>
  );
}
