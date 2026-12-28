import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import type { getBillingSummary } from "@/lib/billing/summary";

type BillingSummary = Awaited<ReturnType<typeof getBillingSummary>>;
import { UpgradeRequestForm } from "./upgrade-request-form";

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <li>
      <div className="flex justify-between gap-3"><span className="font-semibold">{label}</span><span className="tabular-nums text-muted-foreground">{used} of {limit}</span></div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)} className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-secondary"><div className={pct >= 100 ? "h-full bg-marigold" : "h-full bg-primary"} style={{ width: `${pct}%` }} /></div>
    </li>
  );
}

/** Pure view of the billing summary. `canUpgrade` is true only for roles that may change the plan. */
export function BillingView({ s, canUpgrade }: { s: BillingSummary; canUpgrade: boolean }) {
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <PageHeader title="Plan and billing" actions={<><Badge tone={s.plan === "PRO" ? "success" : "neutral"}>{s.plan === "PRO" ? "Pro" : "Free"}</Badge>{s.founding && <Badge tone="warning">Founding host</Badge>}</>} description={s.plan === "PRO" && s.periodEnd ? `Paid until ${s.periodEnd.toISOString().slice(0, 10)}` : undefined} />
      {s.lockedProperties > 0 && (
        <Card className="!border-[#e3a008] !bg-[#fdf0c9]">
          <p className="flex flex-wrap items-center gap-2 font-semibold"><Badge tone="warning">Locked</Badge>{s.lockedProperties} of your properties {s.lockedProperties === 1 ? "is" : "are"} over your plan</p>
          <p className="mt-1">Their calendars and bookings keep working, but they are hidden from your public site until you upgrade.</p>
        </Card>
      )}
      <Card>
        <CardTitle>Usage</CardTitle>
        <ul className="mt-4 flex flex-col gap-4">
          <Meter label="Properties" used={s.usage.properties} limit={s.limits.properties} />
          <Meter label="Team members" used={s.usage.teamMembers} limit={s.limits.teamMembers} />
          <Meter label="Booking emails read this month" used={s.usage.emailsThisMonth} limit={s.limits.aiEmailsPerMonth} />
        </ul>
      </Card>
      {s.plan === "FREE" && canUpgrade && (
        <Card className="!border-[3px] !border-primary">
          <CardTitle>Upgrade to Pro</CardTitle>
          <p className="mt-1 text-muted-foreground">Tell us and our team will contact you, confirm your payment and switch you to Pro. There is no online checkout yet.</p>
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
