import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { UserManager } from "@/bo/components/admin/user-manager";
import { requireAdminRole } from "@/bo/lib/auth/current-user";
import { teamMembers } from "@/bo/lib/team";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  await requireAdminRole(["SUPER_ADMIN"]);
  const team = await teamMembers();
  return (
    <AdminPage>
      <PageHeader title="Team" description="Who can get into your back office, and what each of them can do." />
      <UserManager initialUsers={team.filter((m) => m.role !== "OWNER").map((m) => ({ id: m.id, name: m.name, email: m.email, phone: m.phone, role: m.role }))} />
    </AdminPage>
  );
}
