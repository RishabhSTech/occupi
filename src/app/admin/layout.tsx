import { headers } from "next/headers";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireMembership } from "@/lib/auth/guards";
import { siteUrlFor } from "@/lib/growth/share";
import { platformAdminEmailFor } from "@/lib/platform/auth";
import { currentOrganization } from "@/lib/tenancy/current-organization";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const m = await requireMembership();
  const [org, adminEmail] = await Promise.all([currentOrganization(m.userId, m.organizationId), platformAdminEmailFor(m.userId)]);
  const pathname = (await headers()).get("x-pathname") ?? "/admin";
  return <AdminShell orgName={org.name} siteUrl={siteUrlFor(org.slug)} tourKey={`occupi.tour.v1:${m.userId}`} role={m.role} pathname={pathname} platformAdmin={!!adminEmail}>{children}</AdminShell>;
}
