import type { Metadata, Viewport } from "next";
import { after } from "next/server";
import { AdminMobileNav } from "@/bo/components/admin/admin-mobile-nav";
import { AdminSidebar } from "@/bo/components/admin/admin-sidebar";
import { AdminTopBar } from "@/bo/components/admin/admin-top-bar";
import { GuidedTour } from "@/bo/components/admin/guided-tour";
import { NavigationProgressProvider } from "@/bo/components/admin/navigation-progress";
import { QuickAddProvider } from "@/bo/components/admin/quick-add";
import { Toaster } from "@/bo/components/ui/sonner";
import { getCurrentAdminUser } from "@/bo/lib/auth/current-user";
import { CLEANING_STAFF_ROLES } from "@/bo/lib/auth/roles";
import { db } from "@/bo/lib/db";
import { operatingProperty } from "@/bo/lib/property/back-office";
import { getUnreadNotifications } from "@/bo/lib/queries/admin-metrics";
import { getExpenseCategories } from "@/bo/lib/queries/finance";
import { teamMembers } from "@/bo/lib/team";
import { siteUrlFor } from "@/lib/growth/share";
import { syncOnOpen } from "@/lib/jobs/on-open";
import { platformAdminEmailFor } from "@/lib/platform/auth";
import { currentOrganization } from "@/lib/tenancy/current-organization";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Back office", robots: { index: false, follow: false } };
export const viewport: Viewport = { viewportFit: "cover" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getCurrentAdminUser();
  const cleaner = user.role === "CLEANER";
  after(() => syncOnOpen(user.organizationId).catch((error) => console.error("[on-open]", error instanceof Error ? error.message : "unknown error")));
  const [org, adminEmail, notifications, properties, categories, team] = await Promise.all([
    currentOrganization(user.id, user.organizationId),
    platformAdminEmailFor(user.id),
    cleaner ? Promise.resolve([]) : getUnreadNotifications(),
    db.property.findMany({
      where: operatingProperty,
      select: { id: true, name: true, slug: true, units: { select: { id: true, name: true }, orderBy: { name: "asc" } } },
      orderBy: { name: "asc" },
    }),
    getExpenseCategories(),
    teamMembers(),
  ]);

  return (
    <QuickAddProvider
      data={{
        role: user.role,
        userId: user.id,
        properties: properties.map((p) => ({ id: p.id, name: p.name, units: p.units })),
        categories: categories.map((c) => ({ id: c.id, name: c.name, group: c.group, isRefundableDeposit: c.isRefundableDeposit })),
        staff: team.filter((m) => CLEANING_STAFF_ROLES.includes(m.role)).map((m) => ({ id: m.id, name: m.name })),
        payers: team.filter((m) => m.role !== "CLEANER" && m.role !== "OWNER").map((m) => m.name),
      }}
    >
      <NavigationProgressProvider>
        <div className="admin-app flex min-h-svh">
          <AdminSidebar role={user.role} userName={user.name} scoped={false} orgName={org.name} siteUrl={siteUrlFor(org.slug)} platformAdmin={!!adminEmail} />
          <div className="flex min-w-0 flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
            <AdminTopBar
              role={user.role}
              scoped={false}
              notifications={notifications.map((n) => ({ id: n.id, title: n.title, body: n.body, severity: n.severity, link: n.link, createdAt: n.createdAt.toISOString() }))}
              properties={properties.map(({ id, name, slug }) => ({ id, name, slug }))}
            />
            <main className="flex-1">{children}</main>
          </div>
          <AdminMobileNav role={user.role} userName={user.name} scoped={false} />
        </div>
        {!cleaner && <GuidedTour storageKey={`occupi.tour.v2:${user.id}`} role={user.role} />}
        <Toaster />
      </NavigationProgressProvider>
    </QuickAddProvider>
  );
}
