import { requireMembership } from "@/lib/auth/guards";
import { withTenant } from "@/lib/db/tenant";

export default async function AdminPage() {
  const membership = await requireMembership();
  const org = await withTenant({ organizationId: membership.organizationId, userId: membership.userId }, (tx) =>
    tx.organization.findUniqueOrThrow({ where: { id: membership.organizationId } }),
  );
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-semibold">{org.name}</h1>
      <p>Signed in as {membership.role.toLowerCase()}.</p>
    </main>
  );
}
