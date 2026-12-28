import "server-only";
import { cookies, headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import type { MembershipRole } from "@prisma/client";
import { withTenant } from "@/lib/db/tenant";
import { ORG_SLUG_HEADER } from "@/lib/tenancy/request-headers";
import { readSession, SESSION_COOKIE, type SessionClaims } from "@/lib/auth/session";

export type Membership = { userId: string; organizationId: string; role: MembershipRole };

/**
 * The user's membership in the organization with this slug, or null. An unknown
 * slug and a non-member look the same on purpose: row-level security hides
 * organizations the user does not belong to.
 */
export async function findMembership(userId: string, orgSlug: string): Promise<Membership | null> {
  if (!orgSlug) return null;
  return withTenant({ userId }, async (tx) => {
    const org = await tx.organization.findUnique({ where: { slug: orgSlug } });
    if (!org || org.status !== "ACTIVE") return null; // a suspended organization is closed to its members too
    const membership = await tx.membership.findUnique({
      where: { organizationId_userId: { organizationId: org.id, userId } },
    });
    return membership ? { userId, organizationId: org.id, role: membership.role } : null;
  });
}

/** Page guard: the signed-in session, or a redirect to /signin. */
export async function requireSession(): Promise<SessionClaims> {
  const session = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect("/signin");
  return session;
}

/** Page guard for the organization on the current host: its membership, or a 403 page. */
export async function requireMembership(orgSlug?: string): Promise<Membership & { orgSlug: string }> {
  const session = await requireSession();
  const slug = orgSlug ?? (await headers()).get(ORG_SLUG_HEADER);
  if (!slug) redirect("/start");
  const membership = await findMembership(session.userId, slug);
  if (!membership) forbidden();
  return { ...membership, orgSlug: slug };
}
