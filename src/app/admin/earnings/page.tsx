import { SourceTag } from "@/components/admin/today-list";
import { TestDataNote } from "@/components/admin/test-data-note";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { SOURCE_BAR } from "@/components/stay-timeline";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { getEarnings } from "@/lib/dashboard/earnings";
import { formatINR } from "@/lib/format";
import { hasTestData } from "@/lib/onboarding/test-data";
import { cn } from "@/lib/utils";

const name = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });

export default async function EarningsPage() {
  const m = await requireMembership();
  if (!can(m.role, "property:write")) {
    return (<><PageHeader title="Earnings" /><EmptyState message="Only owners and managers can see earnings." /></>);
  }
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const [e, testing] = await Promise.all([getEarnings(actor), hasTestData(actor)]);
  const top = Math.max(1, ...e.months.map((r) => r.value));
  const all = e.sources.reduce((n, s) => n + s.value, 0);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Earnings" description="The value of your bookings, counted in the month the guest checks in. Cancelled bookings are left out." />
      {testing && <TestDataNote />}
      <div className="panel grid grid-cols-2 gap-px overflow-hidden !bg-border lg:grid-cols-4">
        <Stat label="This month" value={formatINR(e.current.value)} />
        <Stat label="Bookings this month" value={e.current.bookings} />
        <Stat label="Nights booked this month" value={e.current.nights} />
        <Stat label="How full this month" value={`${e.occupancy}%`} />
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[2fr_1fr]">
        <section aria-label="Month by month" className="panel p-4">
          <h2>Month by month</h2>
          <ol className="mt-4 grid grid-cols-6 gap-2">
            {e.months.map((r) => (
              <li key={r.month} className="flex min-w-0 flex-col items-center gap-1">
                <span className="text-xs tabular-nums">{formatINR(r.value)}</span>
                <span className="flex h-40 w-full items-end rounded-md bg-mist" aria-hidden>
                  <span className={cn("w-full rounded-md", r.current ? "bg-primary" : "bg-[#9db5ee]")} style={{ height: `${Math.round((r.value / top) * 100)}%` }} />
                </span>
                <span className={cn("text-xs", r.current ? "font-bold" : "text-muted-foreground")}>{name(r.month)}</span>
              </li>
            ))}
          </ol>
        </section>
        <section aria-label="Where bookings come from" className="panel p-4">
          <h2>Where bookings come from</h2>
          {e.sources.length === 0 ? <p className="mt-2 text-muted-foreground">No bookings yet.</p> : (
            <ul className="mt-3 flex flex-col gap-3">
              {e.sources.map((s) => (
                <li key={s.source}>
                  <p className="flex justify-between gap-3"><SourceTag source={s.source} /><span className="tabular-nums">{formatINR(s.value)}</span></p>
                  <span aria-hidden className="mt-1 block h-2 rounded-full bg-mist"><span className={cn("block h-2 rounded-full", SOURCE_BAR[s.source])} style={{ width: `${all ? Math.round((s.value / all) * 100) : 0}%` }} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
