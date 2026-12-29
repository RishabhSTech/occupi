import { requireMembership } from "@/lib/auth/guards";
import { assertCan } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { siteUrlFor } from "@/lib/growth/share";
import { WelcomeFlow } from "./welcome-flow";

export default async function WelcomePage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  assertCan(actor, "property:write");
  const [org, draft] = await withTenant(actor, (tx) =>
    Promise.all([
      tx.organization.findUniqueOrThrow({ where: { id: m.organizationId }, select: { slug: true, name: true } }),
      // A host who left half way picks up where they stopped instead of adding the property twice.
      tx.property.findFirst({ where: { isSample: false, status: "DRAFT" }, orderBy: { createdAt: "asc" }, select: { id: true, _count: { select: { photos: true } } } }),
    ]),
  );
  return <WelcomeFlow businessName={org.name} siteUrl={siteUrlFor(org.slug)} draft={draft ? { id: draft.id, hasPhoto: draft._count.photos > 0 } : null} />;
}
