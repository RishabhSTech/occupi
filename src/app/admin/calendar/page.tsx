import Link from "next/link";
import { CalendarTimeline } from "@/components/admin/calendar-timeline";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { getCalendarGrid } from "@/lib/dashboard/calendar-grid";
import { addDays, parseStrictISODate, toISODate, todayIST } from "@/lib/dates";
import { formatDateShort } from "@/lib/format";
import { listProperties } from "@/lib/property/properties";
import { BlockForm } from "./block-form";

const DAYS = 14;

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const params = await searchParams;
  const start = parseStrictISODate(params.from) ?? todayIST();
  const grid = await getCalendarGrid(actor, { from: toISODate(start), days: DAYS, withSample: true });
  const properties = can(m.role, "block:write") ? (await listProperties(actor)).filter((p) => p.status !== "ARCHIVED") : [];
  const link = (d: Date) => `/admin/calendar?from=${toISODate(d)}`;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Calendar"
        description={`${formatDateShort(grid.days[0])} to ${formatDateShort(grid.days[grid.days.length - 1])}. Click an empty night to book it; click a coloured bar to open the booking.`}
        actions={
          <nav aria-label="Move through dates" className="segmented">
            <Link href={link(addDays(start, -DAYS))}>Earlier</Link>
            <Link href="/admin/calendar">Today</Link>
            <Link href={link(addDays(start, DAYS))}>Later</Link>
          </nav>
        }
      />
      {grid.rows.length === 0 ? (
        <EmptyState message="Add a home to see its calendar." action={can(m.role, "property:write") ? { href: "/admin/properties", label: "Add a home" } : undefined} />
      ) : (
        <CalendarTimeline days={grid.days} rows={grid.rows} canBook={can(m.role, "reservation:write")} />
      )}
      {properties.length > 0 && (
        <section aria-label="Block dates" className="panel p-4">
          <h2>Block or unblock nights</h2>
          <p className="mt-1 text-muted-foreground">For repairs, cleaning or your own family. Blocked nights also go out on your calendar links.</p>
          <BlockForm properties={properties.map((p) => ({ id: p.id, name: p.name }))} />
        </section>
      )}
    </div>
  );
}
