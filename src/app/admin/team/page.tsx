import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { listMembers } from "@/lib/tenancy/members";
import { TeamManager } from "./team-manager";

export default async function TeamPage() {
  const m = await requireMembership();
  if (!can(m.role, "members:write")) {
    return (<><PageHeader title="Team" /><EmptyState message="Only the business owner manages the team." /></>);
  }
  const members = await listMembers({ userId: m.userId, organizationId: m.organizationId, role: m.role });
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <PageHeader title="Team" description="Give each person only what they need. They sign in with their email. The first time, we email them a code to set a password." />
      <TeamManager members={members} />
    </div>
  );
}
