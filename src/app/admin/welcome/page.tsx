import { requireMembership } from "@/lib/auth/guards";
import { assertCan } from "@/lib/auth/permissions";
import { currentOrganization } from "@/lib/tenancy/current-organization";
import { siteUrlFor } from "@/lib/growth/share";
import { WelcomeFlow } from "./welcome-flow";

export default async function WelcomePage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  assertCan(actor, "property:write");
  const org = await currentOrganization(m.userId, m.organizationId);
  const siteUrl = siteUrlFor(org.slug);
  return <WelcomeFlow businessName={org.name} siteUrl={siteUrl} />;
}
