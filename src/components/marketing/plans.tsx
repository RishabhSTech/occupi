import Link from "next/link";
import { FOUNDING_PRICE_PAISE, PLANS, PRO_PRICE_PAISE } from "@/lib/billing/plans";
import { PRIMARY_CTA, SECONDARY_CTA } from "./cta";

const rupees = (paise: number) => (paise / 100).toLocaleString("en-IN");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Plans({ seatsLeft }: { seatsLeft: number | null }) {
  const f = PLANS.FREE.limits;
  const p = PLANS.PRO.limits;
  return (
    <section aria-labelledby="plans-title" className="mx-auto max-w-5xl px-4 py-10">
      <h2 id="plans-title" className="text-center text-2xl font-semibold sm:text-3xl">Simple pricing</h2>
      <p className="mx-auto mt-2 max-w-xl text-center text-muted-foreground">0% commission on direct bookings on every plan.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <article className="flex flex-col rounded-2xl border border-border bg-card p-6">
          <h3 className="text-lg font-semibold">Free</h3>
          <p className="mt-1 text-3xl font-semibold">Rs 0</p>
          <ul className="mt-4 flex flex-1 flex-col gap-2 text-sm">
            <li>{plural(f.properties, "property", "properties")}</li>
            <li>Your own booking site</li>
            <li>Calendar and iCal sync</li>
            <li>{f.aiEmailsPerMonth} booking emails read a month</li>
            <li>{plural(f.teamMembers, "team member", "team members")}</li>
            <li>Small &quot;Powered by Occupi&quot; badge on your site</li>
          </ul>
          <Link href="/signin" className={`${SECONDARY_CTA} mt-6`}>Start free</Link>
        </article>
        <article className="flex flex-col rounded-2xl border-2 border-primary bg-card p-6">
          <h3 className="text-lg font-semibold">Pro</h3>
          <p className="mt-1 text-3xl font-semibold">Rs {rupees(PRO_PRICE_PAISE)}<span className="text-base font-normal text-muted-foreground"> / month, excl. GST</span></p>
          <ul className="mt-4 flex flex-1 flex-col gap-2 text-sm">
            <li>Up to {plural(p.properties, "property", "properties")}</li>
            <li>{p.aiEmailsPerMonth.toLocaleString("en-IN")} booking emails read a month</li>
            <li>Up to {plural(p.teamMembers, "team member", "team members")}</li>
            <li>Owner portal for property owners</li>
            <li>No Occupi badge on your site</li>
            <li>GST invoice for every payment</li>
          </ul>
          <Link href="/signin" className={`${PRIMARY_CTA} mt-6`}>Start free, upgrade anytime</Link>
        </article>
      </div>
      <div className="mt-6 rounded-2xl bg-accent p-5 text-center">
        <h3 className="font-semibold">Founding 100</h3>
        <p className="mt-1 text-sm">The first 100 hosts get Pro at Rs {rupees(FOUNDING_PRICE_PAISE)} a month, excl. GST, locked for as long as they stay, a founder badge and help moving their bookings in. {seatsLeft === null ? "Limited places." : `${seatsLeft} of 100 places left.`}</p>
      </div>
    </section>
  );
}
