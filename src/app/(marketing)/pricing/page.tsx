import type { Metadata } from "next";
import { Check, IndianRupee, Minus } from "lucide-react";
import { PageHero } from "@/components/marketing/kit";
import { Faq, type Question } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { Plans } from "@/components/marketing/plans";
import { SavingsCalculator } from "@/components/marketing/savings-calculator";
import { DIRECT_PRICE_PAISE, PAID_EMAILS, PRO_PRICE_PAISE, rupees, UNPAID_EMAILS, withGst } from "@/lib/billing/plans";

export const metadata: Metadata = { title: "Pricing", description: `First property free for a month, then Direct at ${rupees(DIRECT_PRICE_PAISE)} or Pro at ${rupees(PRO_PRICE_PAISE)} plus GST a month for each live property. 0% commission on direct bookings.`, alternates: { canonical: "/pricing" } };

const ROWS: [string, string, string][] = [
  ["Price per live property, a month", rupees(DIRECT_PRICE_PAISE), rupees(PRO_PRICE_PAISE)],
  ["Your first property, first month", "Free", "Free"],
  ["Calendar and Today screen", "Yes", "Yes"],
  ["Two-way calendar links", "Yes", "Yes"],
  ["Your own booking site", "Yes", "Yes"],
  ["Guest emails and web check-in", "Yes", "Yes"],
  ["Your own price rules", "Yes", "Yes"],
  ["Earnings, expenses and owner statement", "Yes", "Yes"],
  ["Booking emails read into your calendar by AI", "No", "Yes"],
  ["Suggested prices with their reasons", "No", "Yes"],
  ["Commission on direct bookings", "0%", "0%"],
];

const QUESTIONS: Question[] = [
  ["What is the difference between Direct and Pro?", "Pro has everything in Direct, plus the booking inbox, where AI reads your Airbnb, Booking.com and Agoda confirmation emails into your calendar, and suggested prices. Neither plan is a live connection to those sites: both close dates with calendar links."],
  ["Is the first month really free?", "Yes, for your first property on either plan, counted from the day it goes live. It is one free month per host. A second property is paid for from the start, and removing a property and adding it again does not restart the month."],
  ["Can I change plan?", "Yes. Until you pay, including the free month, switch from your billing page. Once you have paid, ask from the same page and our team moves you."],
  ["What happens when the free month ends?", "Ask to pay from your billing page. Nothing is charged by itself. With no payment 7 days after the month ends, the property is hidden from your public site until you pay."],
  ["Is GST included?", `No. 18% GST is added: Direct comes to ${rupees(withGst(DIRECT_PRICE_PAISE))} and Pro to ${rupees(withGst(PRO_PRICE_PAISE))}, for each live property a month. Every payment comes with a GST invoice.`],
  ["Do I need GST to use Occupi?", "No. No GST is added to your guest prices. If your business is registered for GST, ask for the GST add-on from your billing page: it adds GST to your prices and makes GST invoices for your guests."],
  ["What counts as a live property?", "One that is showing on your booking site. Drafts and archived properties cost nothing."],
  ["How do I pay?", "Ask from your billing page. Our team confirms your payment and you get a GST invoice. There is no online checkout yet."],
  ["What happens if I stop paying?", "Nothing is deleted. Your properties are hidden from your public site, while their calendars and bookings keep working."],
  ["What counts as a booking email?", `One email from Airbnb, Booking.com or Agoda that Occupi reads, on Pro. That is up to ${UNPAID_EMAILS} a month before a property is paid for and ${PAID_EMAILS.toLocaleString("en-IN")} after.`],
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

export default function PricingPage() {
  return (
    <>
      <PageHero pill="Pricing" icon={<IndianRupee aria-hidden className="size-4" />} title="Two plans," accent="no commission" intro="Your first property is free for a month. After that, pay for each property you keep live. No share of what guests pay you." primary={null} />
      <Plans heading={false} />
      <section aria-labelledby="cmp" className="wrap max-w-4xl pb-16">
        <h2 id="cmp" className="text-center text-[2rem] sm:text-[2.75rem]">Direct and <span className="accent">Pro</span></h2>
        <div className="card lift mt-8 overflow-x-auto px-4 py-2 sm:px-8">
          <table className="w-full border-collapse text-left text-sm sm:text-base">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-3 pr-3 font-semibold">What you get</th>
                <th scope="col" className="w-16 py-3 pr-2 font-semibold sm:w-32">Direct</th>
                <th scope="col" className="w-16 py-3 font-semibold text-primary sm:w-32">Pro</th>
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
        <p className="mt-3 text-sm text-muted-foreground">Prices exclude GST (18%).</p>
      </section>
      <SavingsCalculator />
      <Faq questions={QUESTIONS} title="Pricing" accent="questions" />
      <FinalCta />
    </>
  );
}
