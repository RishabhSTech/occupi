import Link from "next/link";
import { CalendarRange, LayoutList } from "lucide-react";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { MasterCalendar } from "@/bo/components/admin/master-calendar";
import { PropertyMonthCalendar } from "@/bo/components/admin/property-month-calendar";
import { Panel } from "@/bo/components/admin/panel";
import { BlockForm } from "./block-form";
import { Button } from "@/bo/components/ui/button";
import { getCalendarData } from "@/bo/lib/queries/calendar";
import {
  getPropertyMonth, getPropertyNavigation,
} from "@/bo/lib/queries/property-calendar";
import { addDays, parseISODate, toISODate, todayUTC } from "@/bo/lib/dates";
import { cn } from "@/lib/utils";
import { requireAdminPage, inScope } from "@/bo/lib/auth/guards";
import { OFFICE_ROLES } from "@/bo/lib/auth/roles";

export const dynamic = "force-dynamic";

const WINDOW_DAYS = 28;

export default async function CalendarPage({
  searchParams,
}: PageProps<"/admin/calendar">) {
  const { scope } = await requireAdminPage(OFFICE_ROLES);
  const params = await searchParams;
  const propertyId = typeof params.property === "string" ? params.property : null;
  const monthParam = typeof params.month === "string" ? params.month : null;
  const isMonthView =
    params.view === "month" || Boolean(propertyId) || Boolean(monthParam);

  const navigation = (await getPropertyNavigation()).filter((p) => inScope(scope, p.id));

  // Per-property month view
  if (isMonthView && navigation.length > 0) {
    // Only properties on the navigation list - retired ones are left out.
    const activeId = propertyId && navigation.some((p) => p.id === propertyId) ? propertyId : navigation[0].id;
    const month = monthParam
      ? parseISODate(`${monthParam}-01`)
      : todayUTC();

    const data = await getPropertyMonth(activeId, month);

    return (
      <AdminPage>
        <PageHeader
          title="Calendar"
          description="One property at a time, a full month at a glance."
          actions={<ViewToggle active="month" />}
        />
        <div className="mt-6">
          <PropertyMonthCalendar
            property={data.property}
            month={data.month}
            unitRows={data.unitRows}
            occupancyPercent={data.occupancyPercent}
            nightsBooked={data.nightsBooked}
            capacity={data.capacity}
            navigation={navigation}
          />
        </div>
        <BlockPanel properties={navigation} />
      </AdminPage>
    );
  }

  // Multi-property timeline view
  const fromParam = typeof params.from === "string" ? params.from : null;
  const start = fromParam ? parseISODate(fromParam) : addDays(todayUTC(), -3);
  const rows = (await getCalendarData(start, WINDOW_DAYS)).filter((row) => inScope(scope, row.propertyId));
  const days = Array.from({ length: WINDOW_DAYS }, (_, i) =>
    toISODate(addDays(start, i)),
  );

  return (
    <AdminPage>
      <PageHeader
        title="Calendar"
        description="Every unit, every night. Colour marks the booking source."
        actions={<ViewToggle active="timeline" />}
      />
      <div className="mt-6">
        <MasterCalendar rows={rows} days={days} startDate={toISODate(start)} />
      </div>
      {navigation.length > 0 && <BlockPanel properties={navigation} />}
    </AdminPage>
  );
}

function BlockPanel({ properties }: { properties: { id: string; name: string }[] }) {
  return (
    <Panel className="mt-6" title="Block nights" description="Close dates for your own use or repairs. Unblock opens them again.">
      <BlockForm properties={properties.map(({ id, name }) => ({ id, name }))} />
    </Panel>
  );
}

function ViewToggle({ active }: { active: "timeline" | "month" }) {
  return (
    <div className="flex gap-1 rounded-lg border border-border bg-card p-1">
      <Button
        render={<Link href="/admin/calendar" />}
        variant="ghost"
        size="sm"
        className={cn(active === "timeline" && "bg-muted text-foreground")}
      >
        <LayoutList />
        All properties
      </Button>
      <Button
        render={<Link href="/admin/calendar?view=month" />}
        variant="ghost"
        size="sm"
        className={cn(active === "month" && "bg-muted text-foreground")}
      >
        <CalendarRange />
        Month view
      </Button>
    </div>
  );
}
