import Link from "next/link";
import { SetupChecklist } from "@/components/admin/setup-checklist";
import { TodayList } from "@/components/admin/today-list";
import { WeekStrip } from "@/components/admin/week-strip";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { getToday } from "@/lib/dashboard/today";
import { getChecklist } from "@/lib/onboarding/checklist";

export default async function AdminPage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const [today, checklist] = await Promise.all([getToday(actor), can(m.role, "property:write") ? getChecklist(actor) : Promise.resolve(null)]);
  const nice = new Date(`${today.date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Today"
        description={nice}
        actions={can(m.role, "reservation:write") && <Link href="/admin/reservations/new" className="inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">Add a booking</Link>}
      />
      {checklist && <SetupChecklist checklist={checklist} />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Arriving today" value={today.arrivals.length} />
        <Stat label="Leaving today" value={today.departures.length} />
        <Stat label="Staying now" value={today.inHouse.length} />
        <Stat label="New enquiries" value={today.newEnquiries} hint={today.newEnquiries > 0 ? "Open Booking site to reply" : undefined} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <TodayList title="Arrivals" stays={today.arrivals} empty={{ message: "No arrivals today.", href: "/admin/reservations/new", label: "Add a booking" }} />
        <TodayList title="Departures" stays={today.departures} empty={{ message: "No departures today.", href: "/admin/calendar", label: "Open the calendar" }} />
      </div>
      <section aria-label="This week" className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">The next seven nights</h2>
        <WeekStrip days={today.weekOccupancy} />
      </section>
    </div>
  );
}
