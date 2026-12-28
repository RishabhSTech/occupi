import { headers } from "next/headers";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireMembership } from "@/lib/auth/guards";
import { withTenant } from "@/lib/db/tenant";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const m = await requireMembership();
  const org = await withTenant({ userId: m.userId, organizationId: m.organizationId }, (tx) => tx.organization.findUniqueOrThrow({ where: { id: m.organizationId }, select: { name: true } }));
  const pathname = (await headers()).get("x-pathname") ?? "/admin";
  return <AdminShell orgName={org.name} role={m.role} pathname={pathname}>{children}</AdminShell>;
}
