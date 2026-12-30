import { BedDouble, BellRing, LogIn, LogOut, Plus } from "lucide-react";
import Link from "next/link";
import { CalendarTimeline } from "@/components/admin/calendar-timeline";
import { SetupChecklist } from "@/components/admin/setup-checklist";
import { TodayList } from "@/components/admin/today-list";
import { WeekStrip } from "@/components/admin/week-strip";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { getCalendarGrid } from "@/lib/dashboard/calendar-grid";
import { getToday } from "@/lib/dashboard/today";
import { toISODate, todayIST } from "@/lib/dates";
import { getChecklist } from "@/lib/onboarding/checklist";

export default async function AdminPage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const [today, checklist, grid] = await Promise.all([
    getToday(actor),
    can(m.role, "property:write") ? getChecklist(actor) : Promise.resolve(null),
    can(m.role, "property:read") ? getCalendarGrid(actor, { from: toISODate(todayIST()), days: 14 }) : Promise.resolve(null),
  ]);
  const nice = new Date(`${today.date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Today"
        description={nice}
        actions={can(m.role, "reservation:write") && <Link href="/admin/reservations/new" className="btn btn-primary"><Plus className="size-4" aria-hidden /> Add a booking</Link>}
      />
      {checklist && <SetupChecklist checklist={checklist} />}
      <div className="panel grid grid-cols-2 gap-px overflow-hidden !bg-border lg:grid-cols-4">
        <Stat icon={LogIn} label="Arriving today" value={today.arrivals.length} />
        <Stat icon={LogOut} label="Leaving today" value={today.departures.length} />
        <Stat icon={BedDouble} label="Staying now" value={today.inHouse.length} />
        <Stat icon={BellRing} label="New requests" value={today.newEnquiries} hint={today.newEnquiries > 0 ? "Open Booking site to reply" : undefined} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <TodayList title="Arrivals" stays={today.arrivals} empty={{ message: "No one is arriving today.", href: "/admin/reservations/new", label: "Add a booking" }} />
        <TodayList title="Departures" stays={today.departures} empty={{ message: "No one is leaving today.", href: "/admin/calendar", label: "Open the calendar" }} />
      </div>
      {today.inHouse.length > 0 && <TodayList title="Staying now" stays={today.inHouse} empty={{ message: "", href: "/admin", label: "" }} />}
      {grid && grid.rows.length > 0 ? (
        <section aria-label="Next two weeks" className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <h2>Next two weeks</h2>
            <Link href="/admin/calendar" className="link">Open calendar</Link>
          </div>
          <CalendarTimeline days={grid.days} rows={grid.rows} canBook={can(m.role, "reservation:write")} />
        </section>
      ) : (
        <section aria-label="This week" className="flex flex-col gap-2">
          <h2>The next seven nights</h2>
          <WeekStrip days={today.weekOccupancy} />
        </section>
      )}
    </div>
  );
}
