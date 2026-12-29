import { requireMembership } from "@/lib/auth/guards";
import { assertCan } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { WelcomeFlow } from "./welcome-flow";

export default async function WelcomePage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  assertCan(actor, "property:write");
  const org = await withTenant(actor, (tx) => tx.organization.findUniqueOrThrow({ where: { id: m.organizationId }, select: { slug: true, name: true } }));
  const root = process.env.APP_ROOT_DOMAIN ?? "";
  const siteUrl = `${root.includes("localhost") ? "http" : "https"}://${org.slug}.${root}`;
  return <WelcomeFlow businessName={org.name} siteUrl={siteUrl} />;
}
