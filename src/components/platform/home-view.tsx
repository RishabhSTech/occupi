import { AlertTriangle, CalendarClock, CheckCircle2, Gift, IndianRupee, PhoneCall, Unplug } from "lucide-react";
import Link from "next/link";
import { KpiCard } from "@/bo/components/admin/kpi-card";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { Panel } from "@/bo/components/admin/panel";
import { buttonVariants } from "@/bo/components/ui/button";
import { Ring } from "@/components/ui/ring";
import { collectedByMonth, day, funnel, monthName, needsYou, rupees, totals, type Todo } from "@/lib/platform/insights";
import type { Snapshot } from "@/lib/platform/types";
import { RecordPayment } from "./actions";
import { payTarget, PlanBadges, SetupBar } from "./parts";

const ICONS: Record<Todo["kind"], typeof Gift> = { request: IndianRupee, grace: AlertTriangle, ending: CalendarClock, connection: Unplug, referral: Gift, stuck: PhoneCall };
const TONES: Record<Todo["tone"], string> = { critical: "bg-destructive/10 text-destructive", warning: "bg-[#fdecb8] text-[#6b4700]", default: "bg-secondary text-secondary-foreground" };
const SHOWN = 8;

export function MonthBars({ months }: { months: { month: string; paise: number }[] }) {
  const top = Math.max(1, ...months.map((m) => m.paise));
  return (
    <ul className="grid h-48 grid-cols-6 items-stretch gap-2 sm:gap-4">
      {months.map((m, i) => (
        <li key={m.month} className="flex min-w-0 flex-col items-center justify-end gap-2">
          <span className="text-xs font-semibold whitespace-nowrap tabular-nums">{m.paise ? rupees(m.paise) : ""}</span>
          <span aria-hidden className={`w-full max-w-12 rounded-t-lg ${i === months.length - 1 ? "bg-primary" : "bg-primary/30"}`} style={{ height: `${Math.max(2, (m.paise / top) * 70)}%` }} />
          <span className="text-xs text-muted-foreground">{monthName(m.month)}</span>
          {!m.paise && <span className="sr-only">nothing collected</span>}
        </li>
      ))}
    </ul>
  );
}

export function HomeView({ data }: { data: Snapshot }) {
  const now = new Date(data.takenAt);
  const todos = needsYou(data, now);
  const t = totals(data, now);
  const steps = funnel(data);
  const byId = new Map(data.businesses.map((b) => [b.id, b]));
  const missing = data.checks.filter((c) => !c.ok);
  const open = data.businesses.filter((b) => !b.suspended);

  return (
    <AdminPage>
      <PageHeader
        title="Home"
        description={day(data.takenAt)}
        actions={open.length > 0 && <RecordPayment targets={open.map(payTarget)} sample={data.sample} />}
      />

      {missing.length > 0 && (
        <Link href="/platform/system" className="mt-4 flex items-center gap-2 rounded-2xl border border-[#e3a008]/60 bg-[#fdf3d3]/80 px-4 py-2 text-sm font-medium text-[#5c3d00]">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">{missing.length === 1 ? `${missing[0].label} is not set up.` : `${missing.length} settings are not set up: ${missing.map((c) => c.label[0].toLowerCase() + c.label.slice(1)).join(", ")}.`}</span>
          <span className="shrink-0 underline">See</span>
        </Link>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard hero label="Collected this month" value={rupees(t.collectedPaise)} hint={`Before GST. GST on top: ${rupees(t.collectedGstPaise)}`} />
        <KpiCard label="Paying businesses" value={`${t.paying} of ${t.businesses}`} hint={t.freeAccess ? `${t.freeAccess} more on free access` : `${t.newThisMonth} signed up this month`} />
        <KpiCard label="Live homes" value={String(t.liveHomes)} hint="On guest booking sites" />
        <KpiCard label="Paid homes, per month" value={rupees(t.monthlyPaise)} hint="At list price, before GST" />
      </div>

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-3">
        <Panel title="Needs you" description="Most urgent first" className="lg:col-span-2" flush>
          {todos.length === 0 ? (
            <p className="flex items-center gap-2 px-6 py-6 text-sm text-muted-foreground"><CheckCircle2 className="size-4 text-chart-1" aria-hidden />Nobody is waiting on you.</p>
          ) : (
            <ul className="divide-y divide-border">
              {todos.slice(0, SHOWN).map((todo) => {
                const Icon = ICONS[todo.kind];
                const b = byId.get(todo.businessId)!;
                return (
                  <li key={todo.key} className="flex items-center gap-4 px-6 py-4">
                    <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-xl ${TONES[todo.tone]}`}><Icon className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{todo.title}</span>
                      <span className="block text-xs text-muted-foreground">{todo.detail}</span>
                    </span>
                    {todo.action === "payment" ? (
                      <RecordPayment targets={[payTarget(b)]} sample={data.sample} label="Record" variant="outline" size="sm" />
                    ) : (
                      <Link href={`/platform/businesses/${todo.businessId}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Open</Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {todos.length > SHOWN && <p className="border-t border-border px-6 py-4 text-sm"><Link href="/platform/businesses?show=needs" className="font-medium text-primary">See all {todos.length}</Link></p>}
        </Panel>

        <Panel title="Where hosts get stuck" description="From sign-up to paying">
          <ol className="space-y-4">
            {steps.map((s) => (
              <li key={s.label}>
                <p className="flex items-baseline justify-between gap-2 text-sm">
                  <span>{s.label}</span>
                  <span className="font-semibold tabular-nums">{s.count}</span>
                </p>
                <span aria-hidden className="mt-2 block h-2 overflow-hidden rounded-full bg-foreground/10">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${steps[0].count ? (s.count / steps[0].count) * 100 : 0}%` }} />
                </span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
        <Panel title="Collected, last six months" description="Before GST" className="lg:col-span-2" action={{ href: "/platform/money", label: "Money" }}>
          <MonthBars months={collectedByMonth(data.invoices, now)} />
        </Panel>
        <Panel title="Plans" description="Businesses on each">
          <div className="flex items-center gap-4">
            <Ring used={data.businesses.filter((b) => b.tier === "PRO").length} limit={data.businesses.length} />
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{data.businesses.filter((b) => b.tier === "PRO").length}</span> on Pro,{" "}
              <span className="font-semibold text-foreground">{data.businesses.filter((b) => b.tier === "DIRECT").length}</span> on Direct
            </p>
          </div>
        </Panel>
      </div>

      <Panel title="Newest businesses" className="mt-4" action={{ href: "/platform/businesses", label: "See all" }} flush>
        {data.businesses.length === 0 ? (
          <p className="px-6 py-6 text-sm text-muted-foreground">No businesses yet. Turn on Sample data, at the top or under Help, to see how this fills up.</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.businesses.slice(0, 5).map((b) => (
              <li key={b.id}>
                <Link href={`/platform/businesses/${b.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-4 hover:bg-muted">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{b.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">Signed up {day(b.createdAt)}</span>
                  </span>
                  <SetupBar b={b} />
                  <PlanBadges b={b} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </AdminPage>
  );
}
