import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Ring } from "@/components/ui/ring";
import { FOUNDING_PRICE_PAISE, PRO_PRICE_PAISE, rupees, withGst } from "@/lib/billing/plans";
import type { getBillingSummary } from "@/lib/billing/summary";

type BillingSummary = Awaited<ReturnType<typeof getBillingSummary>>;
import { UpgradeRequestForm } from "./upgrade-request-form";

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  return (
    <li className="flex items-center gap-4 sm:flex-col sm:gap-2 sm:text-center">
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)}>
        <Ring used={used} limit={limit} />
      </div>
      <p>
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm tabular-nums text-muted-foreground">of {limit.toLocaleString("en-IN")}</span>
      </p>
    </li>
  );
}

/** Pure view of the billing summary. `canUpgrade` is true only for roles that may ask to pay. */
export function BillingView({ s, canUpgrade }: { s: BillingSummary; canUpgrade: boolean }) {
  const each = s.founding ? FOUNDING_PRICE_PAISE : PRO_PRICE_PAISE;
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <PageHeader title="Plan and billing" actions={<><Badge tone={s.plan === "PRO" ? "success" : "neutral"}>{s.plan === "PRO" ? "Paid" : "Not paid"}</Badge>{s.founding && <Badge tone="warning">Founding host</Badge>}</>} description={s.plan === "PRO" && s.periodEnd ? `Paid until ${s.periodEnd.toISOString().slice(0, 10)}` : undefined} />
      {s.lockedProperties > 0 && (
        <Card className="!border-[#e3a008] !bg-[#fdf0c9]">
          <p className="flex flex-wrap items-center gap-2 font-semibold"><Badge tone="warning">Hidden</Badge>{s.lockedProperties} of your live properties {s.lockedProperties === 1 ? "is" : "are"} not paid for</p>
          <p className="mt-1">Their calendars and bookings keep working, but they are hidden from your public site until you pay.</p>
        </Card>
      )}
      <Card>
        <CardTitle>Usage</CardTitle>
        <ul className="mt-4 grid gap-4 sm:grid-cols-3">
          <Meter label="Live properties paid for" used={s.usage.properties} limit={s.limits.properties} />
          <Meter label="Team members" used={s.usage.teamMembers} limit={s.limits.teamMembers} />
          <Meter label="Booking emails read this month" used={s.usage.emailsThisMonth} limit={s.limits.aiEmailsPerMonth} />
        </ul>
      </Card>
      {canUpgrade && (
        <Card className="!border-[3px] !border-primary">
          <CardTitle>{s.plan === "PRO" ? "Add more properties" : "Put your property live"}</CardTitle>
          <p className="mt-1 text-muted-foreground">Each live property is {rupees(each)} a month plus GST ({rupees(withGst(each))} with GST). Tell us how many, and our team will confirm your payment. There is no online checkout yet.</p>
          <UpgradeRequestForm />
        </Card>
      )}
      <Card>
        <CardTitle>Invoices</CardTitle>
        {s.invoices.length === 0 ? <p className="mt-2 text-muted-foreground">No invoices yet.</p> : (
          <ul className="mt-2 divide-y divide-border">
            {s.invoices.map((i) => (
              <li key={i.id} className="flex min-h-12 items-center justify-between gap-3">
                <Link className="link" href={`/api/billing/invoices/${i.id}`} target="_blank" rel="noreferrer">{i.number}</Link>
                <span className="text-muted-foreground">{i.issuedAt.toISOString().slice(0, 10)}, {rupees(i.totalPaise)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
