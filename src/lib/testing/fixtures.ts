import { randomUUID } from "node:crypto";
import type { MembershipRole } from "@prisma/client";
import { adminDb } from "@/lib/db/client";
import type { Actor } from "@/lib/auth/permissions";

const orgIds: string[] = [];
const userIds: string[] = [];

export type TestOrg = {
  organizationId: string;
  slug: string;
  actor: (role: MembershipRole) => Actor;
};

/** Creates an organization with one member per requested role (as the owner role, bypassing RLS). */
export async function makeOrg(roles: MembershipRole[] = ["OWNER", "MANAGER", "STAFF", "OWNER_PORTAL"]): Promise<TestOrg> {
  const run = randomUUID().slice(0, 8);
  const org = await adminDb.organization.create({ data: { slug: `t-${run}`, name: `Test ${run}` } });
  orgIds.push(org.id);
  const actors = new Map<MembershipRole, Actor>();
  for (const role of roles) {
    const user = await adminDb.user.create({ data: { email: `${role.toLowerCase()}-${run}@example.com`, name: role } });
    userIds.push(user.id);
    await adminDb.membership.create({ data: { organizationId: org.id, userId: user.id, role } });
    actors.set(role, { userId: user.id, organizationId: org.id, role });
  }
  return {
    organizationId: org.id,
    slug: org.slug,
    actor: (role) => {
      const a = actors.get(role);
      if (!a) throw new Error(`no ${role} in test org`);
      return a;
    },
  };
}

export async function cleanupFixtures() {
  await adminDb.organization.deleteMany({ where: { id: { in: orgIds } } });
  await adminDb.user.deleteMany({ where: { id: { in: userIds } } });
  orgIds.length = 0;
  userIds.length = 0;
}

/** A NextRequest for `path` on the organization's subdomain, signed in as `actor` (no actor = anonymous). */
export async function apiRequest(
  org: TestOrg,
  actor: Actor | null,
  path: string,
  init: { method?: string; body?: unknown; slugHeader?: string | null } = {},
) {
  const { NextRequest } = await import("next/server");
  const { createSession, SESSION_COOKIE } = await import("@/lib/auth/session");
  const { ORG_SLUG_HEADER } = await import("@/lib/tenancy/request-headers");
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (actor) headers.cookie = `${SESSION_COOKIE}=${await createSession({ userId: actor.userId })}`;
  const slug = init.slugHeader === undefined ? org.slug : init.slugHeader;
  if (slug) headers[ORG_SLUG_HEADER] = slug;
  return new NextRequest(`http://${org.slug}.occupi.localhost:3000${path}`, {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}
