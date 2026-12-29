import { Check, Home } from "lucide-react";
import Link from "next/link";
import { FOUNDING_PRICE_PAISE, PLANS, PRO_PRICE_PAISE } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";
import { PRIMARY_CTA, SECONDARY_CTA } from "./cta";

const rupees = (paise: number) => (paise / 100).toLocaleString("en-IN");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** How much of the biggest plan this one gives, drawn as houses and a meter. */
function Capacity({ homes, emails }: { homes: number; emails: number }) {
  const max = PLANS.PRO.limits;
  return (
    <div className="mt-5 rounded-2xl bg-mist p-4">
      <p className="font-semibold">{plural(homes, "property", "properties")}</p>
      <div aria-hidden className="mt-2 grid grid-cols-10 gap-1">
        {Array.from({ length: max.properties }, (_, i) => (
          <Home key={i} className={cn("size-full max-w-7", i < homes ? "fill-direct/20 text-primary" : "text-input")} />
        ))}
      </div>
      <p className="mt-4 font-semibold">{emails.toLocaleString("en-IN")} booking emails a month</p>
      <div aria-hidden className="mt-2 h-3 rounded-full bg-white">
        <span className="block h-full rounded-full bg-direct" style={{ width: `${Math.max(4, (emails / max.aiEmailsPerMonth) * 100)}%` }} />
      </div>
    </div>
  );
}

function Items({ items }: { items: string[] }) {
  return (
    <ul className="mt-5 flex flex-1 flex-col gap-2.5">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5">
          <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
          {t}
        </li>
      ))}
    </ul>
  );
}

export function Plans({ seatsLeft, heading = true }: { seatsLeft: number | null; heading?: boolean }) {
  const f = PLANS.FREE.limits;
  const p = PLANS.PRO.limits;
  return (
    <section aria-label={heading ? undefined : "Plans"} aria-labelledby={heading ? "plans-title" : undefined} id="plans" className="wrap scroll-mt-24 py-16 sm:py-20">
      {heading && <h2 id="plans-title" className="text-center text-3xl sm:text-[2.75rem]">Simple pricing</h2>}
      <div className="mx-auto mt-8 grid max-w-4xl gap-5 md:grid-cols-2">
        <article className="panel flex flex-col p-6 sm:p-7">
          <h3 className="text-2xl">Free</h3>
          <p className="mt-2 font-heading text-5xl font-bold">₹0</p>
          <p className="text-muted-foreground">For your first home.</p>
          <Capacity homes={f.properties} emails={f.aiEmailsPerMonth} />
          <Items items={["Your own booking site", "Calendar and calendar links", "\"Powered by Occupi\" badge"]} />
          <Link href="/signin" className={`${SECONDARY_CTA} mt-7`}>Start free</Link>
        </article>
        <article className="flex flex-col rounded-2xl border-[3px] border-primary bg-card p-6 sm:p-7">
          <h3 className="text-2xl">Pro</h3>
          <p className="mt-2 font-heading text-5xl font-bold">₹{rupees(PRO_PRICE_PAISE)}<span className="font-sans text-lg font-normal text-muted-foreground"> a month, excl. GST</span></p>
          <p className="text-muted-foreground">For hosts with more than one.</p>
          <Capacity homes={p.properties} emails={p.aiEmailsPerMonth} />
          <Items items={["Everything in Free", "No Occupi badge", "GST invoice for every payment"]} />
          <Link href="/signin" className={`${PRIMARY_CTA} mt-7`}>Start free, upgrade anytime</Link>
        </article>
      </div>
      <div className="mx-auto mt-5 flex max-w-4xl flex-col gap-2 rounded-2xl bg-[#fdf0c9] p-6 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div>
          <h3 className="text-xl">Founding 100</h3>
          <p className="mt-1 max-w-xl">Pro at ₹{rupees(FOUNDING_PRICE_PAISE)} a month, excl. GST, locked while you stay. Founder badge and help moving in.</p>
        </div>
        <p className="font-heading text-2xl font-bold whitespace-nowrap">{seatsLeft === null ? "Limited places." : `${seatsLeft} of 100 places left.`}</p>
      </div>
    </section>
  );
}
