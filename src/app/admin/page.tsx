import { syncTurnoverTasks } from "@/bo/lib/operations/turnovers";
import { HomeView } from "@/bo/components/admin/home-view";
import { getCurrentAdminUser } from "@/bo/lib/auth/current-user";
import {
  getChannelHealth, getOccupancySeries, getPortfolioKpis, getRevenueSeries,
  getTodayOperations, getUnreadNotifications, getUpcomingReservations,
} from "@/bo/lib/queries/admin-metrics";
import { requirePortfolioAccess } from "@/bo/lib/auth/guards";
import { OFFICE_ROLES, SETTINGS_ROLES } from "@/bo/lib/auth/roles";
import { currentActor } from "@/bo/lib/booking/actor";
import { getChecklist } from "@/lib/onboarding/checklist";
import { hasTestData } from "@/lib/onboarding/test-data";
import { testLabelsHidden } from "@/lib/onboarding/demo-labels";

export const dynamic = "force-dynamic";

function todayLabel() {
  return new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" }).format(new Date());
}

function greeting() {
  const hour = new Date().getUTCHours() + 5.5; // IST
  const h = hour % 24;
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default async function AdminOverviewPage() {
  // Cleaners land on their task list; property-scoped staff on their bookings.
  await requirePortfolioAccess(OFFICE_ROLES);
  await syncTurnoverTasks().catch((error) => console.error("Turnover sync failed", error));

  const [
    { user }, kpis, revenueSeries, occupancySeries, upcoming, operations,
    channelHealth, allAlerts,
  ] = await Promise.all([
    getCurrentAdminUser(),
    getPortfolioKpis(),
    getRevenueSeries(6),
    getOccupancySeries(6),
    getUpcomingReservations(6),
    getTodayOperations(),
    getChannelHealth(),
    getUnreadNotifications(),
  ]);
  const alerts = allAlerts.slice(0, 4);
  const canSetUp = SETTINGS_ROLES.includes(user.role);
  const actor = await currentActor();
  const [checklist, testing, hidden] = await Promise.all([canSetUp ? getChecklist(actor) : null, hasTestData(actor), testLabelsHidden()]);
  // While recording with made-up data, the set-up list and the test note stay off the screen.
  const recording = testing && hidden;

  return (
    <HomeView
      title={`${greeting()}, ${user.name.split(" ")[0]}`}
      today={todayLabel()}
      kpis={kpis}
      revenueSeries={revenueSeries}
      occupancySeries={occupancySeries}
      upcoming={upcoming}
      operations={operations}
      channelHealth={channelHealth}
      alerts={alerts}
      checklist={recording ? null : checklist}
      showTestNote={testing && canSetUp && !recording}
    />
  );
}
