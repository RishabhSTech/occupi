import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { getBillingSummary } from "@/lib/billing/summary";
import { BillingView } from "./billing-view";

export default async function BillingPage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  if (!can(m.role, "property:write")) {
    return (
      <>
        <PageHeader title="Plan and billing" />
        <EmptyState message="Only owners and managers can see billing." />
      </>
    );
  }
  return <BillingView s={await getBillingSummary(actor)} canUpgrade={can(m.role, "members:write")} />;
}
