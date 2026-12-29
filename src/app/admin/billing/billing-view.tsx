import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { FOUNDING_PRICE_PAISE, PRO_PRICE_PAISE } from "@/lib/billing/plans";
import type { getBillingSummary } from "@/lib/billing/summary";

type BillingSummary = Awaited<ReturnType<typeof getBillingSummary>>;
import { UpgradeRequestForm } from "./upgrade-request-form";

const rupees = (paise: number) => `Rs ${(paise / 100).toLocaleString("en-IN")}`;

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <li>
      <div className="flex justify-between text-sm"><span>{label}</span><span className="tabular-nums text-muted-foreground">{used} of {limit}</span></div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)} className="mt-1 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-primary" style={{ width: `${pct}%` }} /></div>
    </li>
  );
}

/** Pure view of the billing summary. `canUpgrade` is true only for roles that may ask to pay. */
export function BillingView({ s, canUpgrade }: { s: BillingSummary; canUpgrade: boolean }) {
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="Plan and billing" actions={<><Badge tone={s.plan === "PRO" ? "success" : "neutral"}>{s.plan === "PRO" ? "Paid" : "Not paid"}</Badge>{s.founding && <Badge tone="warning">Founding host</Badge>}</>} description={s.plan === "PRO" && s.periodEnd ? `Paid until ${s.periodEnd.toISOString().slice(0, 10)}` : undefined} />
      <Card>
        <CardTitle>Usage</CardTitle>
        <ul className="mt-3 flex flex-col gap-3">
          <Meter label="Live properties paid for" used={s.usage.properties} limit={s.limits.properties} />
          <Meter label="Team members" used={s.usage.teamMembers} limit={s.limits.teamMembers} />
          <Meter label="Booking emails read this month" used={s.usage.emailsThisMonth} limit={s.limits.aiEmailsPerMonth} />
        </ul>
      </Card>
      {s.lockedProperties > 0 && (
        <Card className="border-[var(--color-accent-warm)]">
          <p className="flex items-center gap-2 font-medium"><Badge tone="warning">Hidden</Badge>{s.lockedProperties} of your live properties {s.lockedProperties === 1 ? "is" : "are"} not paid for</p>
          <p className="mt-1 text-sm text-muted-foreground">Their calendars and bookings keep working, but they are hidden from your public site until you pay.</p>
        </Card>
      )}
      {canUpgrade && (
        <Card>
          <CardTitle>{s.plan === "PRO" ? "Add more properties" : "Put your property live"}</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">Each live property is {rupees(s.founding ? FOUNDING_PRICE_PAISE : PRO_PRICE_PAISE)} a month, excl. GST. Tell us how many, and our team will confirm your payment. There is no online checkout yet.</p>
          <div className="mt-3"><UpgradeRequestForm /></div>
        </Card>
      )}
      <Card>
        <CardTitle>Invoices</CardTitle>
        {s.invoices.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No invoices yet.</p> : (
          <ul className="mt-2 divide-y divide-border">
            {s.invoices.map((i) => (
              <li key={i.id} className="flex min-h-11 items-center justify-between gap-3 text-sm">
                <Link className="underline" href={`/api/billing/invoices/${i.id}`} target="_blank" rel="noreferrer">{i.number}</Link>
                <span className="text-muted-foreground">{i.issuedAt.toISOString().slice(0, 10)} · {rupees(i.totalPaise)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
