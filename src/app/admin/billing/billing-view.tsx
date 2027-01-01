import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Ring } from "@/components/ui/ring";
import { rupees, TIERS, withGst } from "@/lib/billing/plans";
import type { getBillingSummary } from "@/lib/billing/summary";

type BillingSummary = Awaited<ReturnType<typeof getBillingSummary>>;
import { PlanChoice } from "./plan-choice";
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

const onDay = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** Pure view of the billing summary. `canUpgrade` is true only for roles that may ask to pay or change plan. */
export function BillingView({ s, canUpgrade }: { s: BillingSummary; canUpgrade: boolean }) {
  const each = TIERS[s.tier].pricePaise;
  const plan = TIERS[s.tier].name;
  const free = s.freeMonth;
  const price = `${rupees(each)} a month plus GST (${rupees(withGst(each))} with GST)`;
  const status = free?.state === "running" ? { tone: "success" as const, label: "Free month" }
    : free?.state === "ended" ? { tone: "warning" as const, label: "Free month over" }
    : s.plan === "PRO" ? { tone: "success" as const, label: "Paid" } : { tone: "neutral" as const, label: "Not paid" };
  const description = free?.state === "running" ? `Free until ${onDay(free.endsAt)}`
    : free?.state === "ended" ? `Your free month ended on ${onDay(free.endsAt)}`
    : s.plan === "PRO" && s.periodEnd ? `Paid until ${s.periodEnd.toISOString().slice(0, 10)}` : undefined;
  // Nothing paid or given: the owner moves between plans alone. Otherwise the team moves them.
  const canSwitch = s.plan === "FREE" || !!s.freeMonth && s.freeMonth.state !== "available";
  const ask = " Tell us how many homes, and our team will confirm your payment. There is no online checkout yet.";
  const offer = free?.state === "available"
    ? { title: "Your first month is free", text: `Set your first home to Live and it is free for a month. After that, each live home on ${plan} is ${price}. A second home is paid for from the start.${ask}` }
    : free?.state === "running"
      ? { title: "After your free month", text: `Your first home is free until ${onDay(free.endsAt)}. After that, each live home on ${plan} is ${price}. Nothing is charged by itself: ask to pay before then to keep it showing. Paid months start when the free one ends.${ask}` }
      : free?.state === "ended"
        ? { title: "Keep your home showing", text: `${s.lockedProperties > 0 ? "Your home is hidden from your public site until you pay." : `Your home stays on your public site until ${onDay(free.hiddenFrom)}. Pay to keep it there.`} Each live home on ${plan} is ${price}.${ask}` }
        : { title: s.plan === "PRO" ? "Add more homes" : "Put your home live", text: `Each live home on ${plan} is ${price}.${ask}` };
  return (
    <div className="columns">
      <PageHeader title="Plan and billing" actions={<><Badge tone="info">{plan}</Badge><Badge tone={status.tone}>{status.label}</Badge></>} description={description} />
      {s.lockedProperties > 0 && (
        <Card className="span-all !border-[#e3a008] !bg-[#fdf0c9]">
          <p className="flex flex-wrap items-center gap-2 font-semibold"><Badge tone="warning">Hidden</Badge>{s.lockedProperties} of your live homes {s.lockedProperties === 1 ? "is" : "are"} not paid for</p>
          <p className="mt-1">Their calendars and bookings keep working, but they are hidden from your public site until you pay.</p>
        </Card>
      )}
      <Card className="span-all">
        <CardTitle>Your plan: {plan}</CardTitle>
        <PlanChoice current={s.tier} canChange={canUpgrade} canSwitch={canSwitch} />
      </Card>
      <Card>
        <CardTitle>Usage</CardTitle>
        <ul className={`mt-4 grid gap-4 ${s.limits.bookingInbox ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          <Meter label={free?.state === "running" ? "Live homes included" : "Live homes paid for"} used={s.usage.properties} limit={s.limits.properties} />
          <Meter label="Team members" used={s.usage.teamMembers} limit={s.limits.teamMembers} />
          {s.limits.bookingInbox && <Meter label="Booking emails read this month" used={s.usage.emailsThisMonth} limit={s.limits.aiEmailsPerMonth} />}
        </ul>
      </Card>
      {canUpgrade && (
        <Card className="!border-primary">
          <CardTitle>{offer.title}</CardTitle>
          <p className="mt-1 text-muted-foreground">{offer.text}</p>
          <UpgradeRequestForm />
        </Card>
      )}
      {canUpgrade && (
        <Card>
          <CardTitle>GST add-on</CardTitle>
          <p className="mt-1 text-muted-foreground">Only for businesses registered for GST: GST on your prices and GST invoices for your guests.</p>
          <Link className="link" href="/admin/gst">See the GST add-on</Link>
        </Card>
      )}
      <Card>
        <CardTitle>Invoices</CardTitle>
        {s.invoices.length === 0 ? <p className="mt-2 text-muted-foreground">No invoices yet.</p> : (
          <ul className="mt-2 divide-y divide-border">
            {s.invoices.map((i) => (
              <li key={i.id} className="flex min-h-12 items-center justify-between gap-4">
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
