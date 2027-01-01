import "server-only";
import { withTenant } from "@/lib/db/tenant";

/** The businesses this person belongs to, oldest first. Row-level security limits the rows to their own. */
export async function myOrganizations(userId: string) {
  return withTenant({ userId }, (tx) => tx.organization.findMany({ orderBy: { createdAt: "asc" }, select: { slug: true, name: true, status: true } }));
}
