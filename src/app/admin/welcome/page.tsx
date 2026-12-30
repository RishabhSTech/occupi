import { requireMembership } from "@/lib/auth/guards";
import { assertCan } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { siteUrlFor } from "@/lib/growth/share";
import { WelcomeFlow } from "./welcome-flow";

export default async function WelcomePage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  assertCan(actor, "property:write");
  const org = await withTenant(actor, (tx) => tx.organization.findUniqueOrThrow({ where: { id: m.organizationId }, select: { slug: true, name: true } }));
  const siteUrl = siteUrlFor(org.slug);
  return <WelcomeFlow businessName={org.name} siteUrl={siteUrl} />;
}
