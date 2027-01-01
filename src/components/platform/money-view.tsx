import { Download } from "lucide-react";
import Link from "next/link";
import { KpiCard } from "@/bo/components/admin/kpi-card";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { Panel } from "@/bo/components/admin/panel";
import { buttonVariants } from "@/bo/components/ui/button";
import { financialYearOf } from "@/lib/billing/invoice";
import { collectedByMonth, day, gstTotals, renewals, rupees, rupeesExact, totals } from "@/lib/platform/insights";
import type { Snapshot } from "@/lib/platform/types";
import { RecordPayment } from "./actions";
import { MonthBars } from "./home-view";
import { payTarget } from "./parts";

const SHOWN = 50;

export function MoneyView({ data }: { data: Snapshot }) {
  const now = new Date(data.takenAt);
  const t = totals(data, now);
  const year = financialYearOf(now);
  const gst = gstTotals(data.invoices, year);
  const due = renewals(data, 30, now);
  const open = data.businesses.filter((b) => !b.suspended);

  return (
    <AdminPage>
      <PageHeader
        title="Money"
        description={`Financial year ${year}`}
        actions={
          <>
            {!data.sample && <a href="/api/platform/invoices/export" download className={buttonVariants({ variant: "outline" })}><Download aria-hidden />Download CSV</a>}
            {open.length > 0 && <RecordPayment targets={open.map(payTarget)} sample={data.sample} />}
          </>
        }
      />

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard hero label="This year, before GST" value={rupees(gst.basePaise)} hint={`${gst.count} invoice${gst.count === 1 ? "" : "s"}`} />
        <KpiCard label="GST collected this year" value={rupees(gst.totalPaise - gst.basePaise)} hint={`CGST ${rupees(gst.cgstPaise)}, SGST ${rupees(gst.sgstPaise)}, IGST ${rupees(gst.igstPaise)}`} />
        <KpiCard label="Collected this month" value={rupees(t.collectedPaise)} hint="Before GST" />
        <KpiCard label="Paid homes, per month" value={rupees(t.monthlyPaise)} hint="At list price, before GST" />
      </div>

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-3">
        <Panel title="Collected, last six months" description="Before GST" className="lg:col-span-2">
          <MonthBars months={collectedByMonth(data.invoices, now)} />
        </Panel>
        <Panel title="Renewals" description="Paid time or free months ending in the next 30 days" flush>
          {due.length === 0 ? (
            <p className="px-6 py-6 text-sm text-muted-foreground">No renewal is due.</p>
          ) : (
            <ul className="divide-y divide-border">
              {due.map((b) => (
                <li key={b.id} className="flex items-center gap-4 px-6 py-4">
                  <span className="min-w-0 flex-1">
                    <Link href={`/platform/businesses/${b.id}`} className="block truncate text-sm font-semibold">{b.name}</Link>
                    <span className={`block text-xs ${b.plan === "GRACE" || b.plan === "FREE_ENDED" ? "font-semibold text-destructive" : "text-muted-foreground"}`}>{b.plan === "GRACE" ? "Ended" : b.plan === "FREE_ENDED" ? "Free month ended" : b.plan === "FREE_MONTH" ? "Free until" : "Until"} {day(b.paidUntil!)}</span>
                  </span>
                  <RecordPayment targets={[payTarget(b)]} sample={data.sample} label="Record" variant="outline" size="sm" />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Invoices" description={data.invoices.length > SHOWN ? `The newest ${SHOWN}. The CSV has them all.` : undefined} className="mt-4" flush>
        {data.invoices.length === 0 ? (
          <p className="px-6 py-6 text-sm text-muted-foreground">Your first invoice appears here when you record a payment.</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.invoices.slice(0, SHOWN).map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-6 py-4 text-sm">
                <span className="min-w-0 flex-1">
                  <Link href={`/platform/businesses/${i.businessId}`} className="block truncate font-semibold">{i.businessName}</Link>
                  <span className="block text-xs break-all text-muted-foreground">{i.number} · {day(i.issuedAt)} · {i.reference}</span>
                </span>
                <span className="font-semibold tabular-nums">{rupeesExact(i.totalPaise)}</span>
                {!data.sample && <a href={`/api/platform/invoices/${i.id}`} target="_blank" rel="noreferrer" className="font-medium text-primary">Invoice</a>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </AdminPage>
  );
}
