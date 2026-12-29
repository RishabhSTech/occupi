import Link from "next/link";
import { FOUNDING_PRICE_PAISE, PLANS, PRO_PRICE_PAISE } from "@/lib/billing/plans";
import { PRIMARY_CTA } from "./cta";

const rupees = (paise: number) => (paise / 100).toLocaleString("en-IN");

export function Plans({ seatsLeft }: { seatsLeft: number | null }) {
  const p = PLANS.PRO.limits;
  return (
    <section aria-labelledby="plans-title" className="mx-auto max-w-5xl px-4 py-10">
      <h2 id="plans-title" className="text-center text-2xl font-semibold sm:text-3xl">Simple pricing</h2>
      <p className="mx-auto mt-2 max-w-xl text-center text-muted-foreground">One price for each live property. 0% commission on direct bookings.</p>
      <article className="mx-auto mt-8 flex max-w-md flex-col rounded-2xl border-2 border-primary bg-card p-6">
        <h3 className="text-lg font-semibold">Per property</h3>
        <p className="mt-1 text-3xl font-semibold">Rs {rupees(PRO_PRICE_PAISE)}<span className="text-base font-normal text-muted-foreground"> / property / month, excl. GST</span></p>
        <ul className="mt-4 flex flex-1 flex-col gap-2 text-sm">
          <li>Your own booking site</li>
          <li>Calendar and iCal sync</li>
          <li>{p.aiEmailsPerMonth.toLocaleString("en-IN")} booking emails read a month</li>
          <li>Up to {p.teamMembers} team members</li>
          <li>Owner portal for property owners</li>
          <li>No Occupi badge on your site</li>
          <li>GST invoice for every payment</li>
        </ul>
        <p className="mt-4 text-sm text-muted-foreground">Set up and save your property first. You pay when you put it live.</p>
        <Link href="/signin?new=1" className={`${PRIMARY_CTA} mt-4`}>Get started</Link>
      </article>
      <div className="mt-6 rounded-2xl bg-accent p-5 text-center">
        <h3 className="font-semibold">Founding 100</h3>
        <p className="mt-1 text-sm">The first 100 hosts get 50% off: Rs {rupees(FOUNDING_PRICE_PAISE)} per property a month, excl. GST, locked for as long as they stay, and get a founder badge and help moving their bookings in. {seatsLeft === null ? "Limited places." : `${seatsLeft} of 100 places left.`}</p>
      </div>
    </section>
  );
}
