import Link from "next/link";
import type { ComponentProps } from "react";
import { AlertTriangle, ArrowUpRight } from "lucide-react";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { KpiCard } from "@/bo/components/admin/kpi-card";
import { HomeQuickActions } from "@/bo/components/admin/home-quick-actions";
import { RevenueChart } from "@/bo/components/charts/revenue-chart";
import { OccupancyChart } from "@/bo/components/charts/occupancy-chart";
import { Badge } from "@/bo/components/ui/badge";
import { EmptyState } from "@/bo/components/site/empty-state";
import { UpcomingList } from "@/bo/components/admin/upcoming-list";
import { Panel } from "@/bo/components/admin/panel";
import { SetupChecklist } from "@/components/admin/setup-checklist";
import { TestDataNote } from "@/components/admin/test-data-note";
import { STAGE_LABEL } from "@/bo/lib/operations/cleaning-stages";
import { formatINR, formatINRCompact, formatPercent } from "@/bo/lib/format";
import type {
  getChannelHealth, getOccupancySeries, getPortfolioKpis, getRevenueSeries,
  getTodayOperations, getUnreadNotifications, getUpcomingReservations,
} from "@/bo/lib/queries/admin-metrics";

type Result<T extends (...args: never[]) => unknown> = Awaited<ReturnType<T>>;

export type HomeViewProps = {
  title: string;
  today: string;
  kpis: Result<typeof getPortfolioKpis>;
  revenueSeries: Result<typeof getRevenueSeries>;
  occupancySeries: Result<typeof getOccupancySeries>;
  upcoming: Result<typeof getUpcomingReservations>;
  operations: Result<typeof getTodayOperations>;
  channelHealth: Result<typeof getChannelHealth>;
  alerts: Result<typeof getUnreadNotifications>;
  checklist: ComponentProps<typeof SetupChecklist>["checklist"] | null;
  showTestNote: boolean;
};

/**
 * The first screen, ordered by what a host needs first: who is coming and going today, the money
 * that brings, then what is ahead, and the longer view last.
 */
export function HomeView({
  title, today, kpis, revenueSeries, occupancySeries, upcoming, operations, channelHealth, alerts, checklist, showTestNote,
}: HomeViewProps) {
  return (
    <AdminPage>
      <PageHeader title={title} description={today} actions={<HomeQuickActions layout="bar" />} />
      <HomeQuickActions layout="tiles" />

      {showTestNote && (
        <div className="mt-4">
          <TestDataNote />
        </div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Panel title="Today" className="lg:col-span-2" action={{ href: "/admin/operations", label: "Cleanings" }}>
          <div className="grid gap-6 sm:grid-cols-3">
            <OpsColumn
              title="Arriving"
              href="/admin/reservations?view=arrivals"
              empty="Nobody arrives today."
              items={operations.arrivals.map((r) => ({
                id: r.id,
                href: `/admin/reservations?view=arrivals&id=${r.id}`,
                primary: r.guest.name,
                secondary: r.property.name,
              }))}
            />
            <OpsColumn
              title="Leaving"
              href="/admin/reservations?view=departures"
              empty="Nobody leaves today."
              items={operations.departures.map((r) => ({
                id: r.id,
                href: `/admin/reservations?view=departures&id=${r.id}`,
                primary: r.guest.name,
                secondary: r.property.name,
              }))}
            />
            <OpsColumn
              title="To clean"
              href="/admin/operations"
              empty="Every home is ready."
              items={operations.cleaning.map((c) => ({
                id: c.id,
                href: "/admin/operations",
                primary: c.property.name,
                secondary: `${STAGE_LABEL[c.status]} · ${c.assignedTo?.name ?? "unassigned"}`,
              }))}
            />
          </div>
        </Panel>

        <div className="flex flex-col gap-4">
          <KpiCard hero label="Money in today" value={formatINR(kpis.todayRevenue)} hint="From guests arriving today" />
          <dl className="soft-card flex-1 divide-y divide-border px-4">
            <Stat label="How full this month" value={formatPercent(kpis.occupancyPercent)} />
            <Stat label="Repairs open" value={String(kpis.openIssues)} warn={kpis.openIssues > 3} />
            <Stat label="Bills to pay" value={formatINRCompact(kpis.pendingPaymentsAmount)} warn={kpis.pendingPaymentsAmount > 0} />
          </dl>
        </div>
      </div>

      {checklist && checklist.doneCount < checklist.total && (
        <div className="mt-4">
          <SetupChecklist checklist={checklist} />
        </div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Panel title="Coming up" className="lg:col-span-2" action={{ href: "/admin/reservations", label: "See all" }}>
          {upcoming.length === 0 ? (
            <EmptyState title="No upcoming bookings" description="New reservations will appear here as they come in." />
          ) : (
            <UpcomingList reservations={upcoming} />
          )}
        </Panel>

        <div className="flex flex-col gap-4">
          <Panel title="Needs your attention">
            {alerts.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing needs your attention.</p>
            ) : (
              <ul className="space-y-4">
                {alerts.map((alert) => (
                  <li key={alert.id} className="flex gap-2">
                    <AlertTriangle
                      className={alert.severity === "CRITICAL" ? "mt-1 size-4 shrink-0 text-destructive" : "mt-1 size-4 shrink-0 text-chart-4"}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{alert.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{alert.body}</p>
                      {alert.link && (
                        <Link href={alert.link} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                          Review
                          <ArrowUpRight className="size-4" />
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel className="hidden lg:block" title="Booking sites" action={{ href: "/admin/integrations", label: "Manage" }}>
            {channelHealth.length === 0 && <p className="text-sm text-muted-foreground">No booking site is linked yet.</p>}
            <ul className="space-y-2">
              {channelHealth.map((channel) => (
                <li key={channel.code} className="flex items-center justify-between gap-4 text-sm">
                  <span className="text-foreground">{channel.name}</span>
                  {channel.errors > 0 ? (
                    <Badge className="border-destructive/25 bg-destructive/10 text-destructive">
                      {channel.errors} error{channel.errors > 1 ? "s" : ""}
                    </Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {channel.connected}/{channel.total} synced
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      {/* Charts are for the desk; on a phone they're on the Reports page. */}
      <div className="mt-4 hidden gap-4 lg:grid lg:grid-cols-2">
        <Panel title="Money in vs money out" description="The last six months">
          <RevenueChart data={revenueSeries} />
        </Panel>
        <Panel title="How full we were" description="Nights booked, month by month">
          <OccupancyChart data={occupancySeries} />
        </Panel>
      </div>
    </AdminPage>
  );
}

function Stat({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={`text-xl font-semibold tabular-nums ${warn ? "text-chart-4" : "text-foreground"}`}>{value}</dd>
    </div>
  );
}

function OpsColumn({
  title,
  href,
  items,
  empty,
}: {
  title: string;
  href: string;
  items: { id: string; href: string; primary: string; secondary: string }[];
  empty: string;
}) {
  return (
    <div>
      <Link href={href} className="flex items-baseline gap-2">
        <span className="text-2xl font-bold tabular-nums text-foreground">{items.length}</span>
        <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
      </Link>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {items.map((item) => (
            <li key={item.id}>
              <Link href={item.href} className="block py-2 active:opacity-70">
                <p className="truncate text-sm font-medium text-foreground">{item.primary}</p>
                <p className="truncate text-xs text-muted-foreground">{item.secondary}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
