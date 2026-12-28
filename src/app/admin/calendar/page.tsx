import Link from "next/link";
import { CalendarTimeline } from "@/components/admin/calendar-timeline";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { getCalendarGrid } from "@/lib/dashboard/calendar-grid";
import { addDays, parseStrictISODate, toISODate, todayIST } from "@/lib/dates";
import { listProperties } from "@/lib/property/properties";
import { BlockForm } from "./block-form";

const DAYS = 14;

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const params = await searchParams;
  const start = parseStrictISODate(params.from) ?? todayIST();
  const grid = await getCalendarGrid(actor, { from: toISODate(start), days: DAYS });
  const properties = can(m.role, "block:write") ? (await listProperties(actor)).filter((p) => p.status !== "ARCHIVED") : [];
  const link = (d: Date) => `/admin/calendar?from=${toISODate(d)}`;
  const nav = "inline-flex h-11 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Calendar"
        description={`${grid.days[0]} to ${grid.days[grid.days.length - 1]}`}
        actions={<><Link className={nav} href={link(addDays(start, -DAYS))}>Earlier</Link><Link className={nav} href="/admin/calendar">Today</Link><Link className={nav} href={link(addDays(start, DAYS))}>Later</Link></>}
      />
      {grid.rows.length === 0 ? (
        <EmptyState message="Add a property to see its calendar." action={can(m.role, "property:write") ? { href: "/admin/properties", label: "Add a property" } : undefined} />
      ) : (
        <CalendarTimeline days={grid.days} rows={grid.rows} canBook={can(m.role, "reservation:write")} />
      )}
      {properties.length > 0 && (
        <section aria-label="Block dates" className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">Block or unblock nights</h2>
          {properties.map((p) => (
            <details key={p.id} className="rounded-xl border border-border bg-card p-3">
              <summary className="min-h-11 cursor-pointer text-sm font-medium leading-[2.75rem]">{p.name}</summary>
              <BlockForm propertyId={p.id} />
            </details>
          ))}
        </section>
      )}
    </div>
  );
}
