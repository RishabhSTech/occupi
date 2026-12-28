import type { Metadata } from "next";
import { Faq } from "@/components/marketing/faq";
import { Plans } from "@/components/marketing/plans";
import { PLANS } from "@/lib/billing/plans";
import { foundingSeatsLeft } from "@/lib/platform/founding";

export const revalidate = 60;
export const metadata: Metadata = { title: "Pricing | Occupi", description: "Free for one property. Pro for hosts with more. 0% commission on direct bookings." };

const f = PLANS.FREE.limits;
const p = PLANS.PRO.limits;
const yes = (v: boolean) => (v ? "Yes" : "No");
const ROWS: [string, string, string][] = [
  ["Properties", String(f.properties), String(p.properties)],
  ["Booking emails read per month", String(f.aiEmailsPerMonth), p.aiEmailsPerMonth.toLocaleString("en-IN")],
  ["Team members", String(f.teamMembers), String(p.teamMembers)],
  ["Owner portal", yes(f.ownerPortal), yes(p.ownerPortal)],
  ["Remove the Occupi badge", yes(f.removeBadge), yes(p.removeBadge)],
  ["Commission on direct bookings", "0%", "0%"],
];

export default async function PricingPage() {
  const seats = await foundingSeatsLeft().then((s) => s.left).catch(() => null);
  return (
    <>
      <div className="mx-auto max-w-3xl px-4 pt-14 text-center">
        <h1 className="text-4xl font-semibold">Pricing</h1>
        <p className="mt-3 text-lg text-muted-foreground">Start free. Upgrade when you add more homes.</p>
      </div>
      <Plans seatsLeft={seats} />
      <section aria-labelledby="cmp" className="mx-auto max-w-3xl px-4 py-6">
        <h2 id="cmp" className="text-xl font-semibold">Compare plans</h2>
        <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border text-left"><th scope="col" className="p-3">Feature</th><th scope="col" className="p-3">Free</th><th scope="col" className="p-3">Pro</th></tr></thead>
            <tbody>{ROWS.map(([k, a, b]) => <tr key={k} className="border-b border-border last:border-0"><th scope="row" className="p-3 text-left font-normal">{k}</th><td className="p-3">{a}</td><td className="p-3">{b}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Prices exclude GST (18%).</p>
      </section>
      <Faq />
    </>
  );
}
