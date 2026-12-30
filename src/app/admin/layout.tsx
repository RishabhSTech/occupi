import { headers } from "next/headers";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireMembership } from "@/lib/auth/guards";
import { withTenant } from "@/lib/db/tenant";
import { platformAdminEmailFor } from "@/lib/platform/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const m = await requireMembership();
  const org = await withTenant({ userId: m.userId, organizationId: m.organizationId }, (tx) => tx.organization.findUniqueOrThrow({ where: { id: m.organizationId }, select: { name: true } }));
  const pathname = (await headers()).get("x-pathname") ?? "/admin";
  const platformAdmin = !!(await platformAdminEmailFor(m.userId));
  return <AdminShell orgName={org.name} role={m.role} pathname={pathname} platformAdmin={platformAdmin}>{children}</AdminShell>;
}
