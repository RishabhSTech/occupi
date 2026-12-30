import { BedDouble, BellRing, CalendarPlus, Lock, LogIn, LogOut, Plus, Share2, Tag, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { CalendarTimeline } from "@/components/admin/calendar-timeline";
import { SetupChecklist } from "@/components/admin/setup-checklist";
import { TestDataButton } from "@/components/admin/test-data-buttons";
import { TestDataNote } from "@/components/admin/test-data-note";
import { TodayList } from "@/components/admin/today-list";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { getCalendarGrid } from "@/lib/dashboard/calendar-grid";
import { getToday } from "@/lib/dashboard/today";
import { toISODate, todayIST } from "@/lib/dates";
import { getChecklist } from "@/lib/onboarding/checklist";
import { hasTestData } from "@/lib/onboarding/test-data";

function Action({ href, icon: Icon, title, text }: { href: string; icon: LucideIcon; title: string; text: string }) {
  return (
    <Link href={href} className="panel flex items-center gap-3 p-3 hover:border-primary">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-md bg-tint text-primary"><Icon className="size-5" /></span>
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
    </Link>
  );
}

export default async function AdminPage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const canEdit = can(m.role, "property:write");
  const canBook = can(m.role, "reservation:write");
  const [today, checklist, grid, testing] = await Promise.all([
    getToday(actor, new Date(), { withSample: true }),
    canEdit ? getChecklist(actor) : Promise.resolve(null),
    getCalendarGrid(actor, { from: toISODate(todayIST()), days: 14, withSample: true }),
    hasTestData(actor),
  ]);
  const nice = new Date(`${today.date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const empty = grid.rows.length === 0;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Home"
        description={nice}
        actions={canBook && <Link href="/admin/reservations/new" className="btn btn-primary"><Plus className="size-4" aria-hidden /> Add a booking</Link>}
      />
      {testing && canEdit && <TestDataNote />}
      {checklist && <SetupChecklist checklist={checklist} />}
      {empty && canEdit && (
        <section aria-label="Get started" className="panel flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2>Add your first home to begin</h2>
            <p className="mt-1 text-muted-foreground">Or load two made-up homes with bookings and try everything first.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/properties" className="btn btn-primary"><Plus className="size-4" aria-hidden /> Add a home</Link>
            {!testing && <TestDataButton loaded={false} />}
          </div>
        </section>
      )}
      {!empty && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {canBook && <Action href="/admin/reservations/new" icon={CalendarPlus} title="Add a booking" text="Phone call or walk-in" />}
          <Action href="/admin/calendar" icon={Lock} title="Close some nights" text="Repairs or your own stay" />
          {can(m.role, "pricing:write") && <Action href="/admin/prices" icon={Tag} title="Change prices" text="Weekends and festivals" />}
          {canEdit && <Action href="/admin/share" icon={Share2} title="Share your site" text="Link and QR code" />}
        </div>
      )}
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
      {!empty && (
        <section aria-label="Next two weeks" className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <h2>Next two weeks</h2>
            <Link href="/admin/calendar" className="link">Open calendar</Link>
          </div>
          <CalendarTimeline days={grid.days} rows={grid.rows} canBook={canBook} />
        </section>
      )}
    </div>
  );
}
