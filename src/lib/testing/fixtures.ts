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
/** Test organizations are on PRO unless a test asks for FREE, so only limit tests meet the Free limits. */
export async function makeOrg(
  roles: MembershipRole[] = ["OWNER", "MANAGER", "STAFF", "OWNER_PORTAL"],
  options: { plan?: "FREE" | "PRO" } = {},
): Promise<TestOrg> {
  const run = randomUUID().slice(0, 8);
  const org = await adminDb.organization.create({ data: { slug: `t-${run}`, name: `Test ${run}` } });
  orgIds.push(org.id);
  if ((options.plan ?? "PRO") === "PRO") {
    await adminDb.subscription.create({ data: { organizationId: org.id, plan: "PRO", status: "ACTIVE", paidProperties: 10, currentPeriodEnd: new Date(Date.now() + 365 * 86_400_000) } });
  }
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

/** A property with one unit created directly in the database, so tests that need many properties do not meet plan limits. */
export async function seedProperty(
  organizationId: string,
  name: string,
  fields: { active?: boolean; maxGuests?: number; bedrooms?: number; bathrooms?: number; beds?: number; basePrice?: number; city?: string; state?: string } = {},
): Promise<{ propertyId: string; unitId: string }> {
  const { active = false, ...rest } = fields;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const p = { maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 10_000, city: "Indore", state: "MP", ...rest };
  const property = await adminDb.property.create({ data: { organizationId, slug, name, status: active ? "ACTIVE" : "DRAFT", ...p } });
  const unit = await adminDb.unit.create({ data: { organizationId, propertyId: property.id, name: "Entire home", maxGuests: p.maxGuests, bedrooms: p.bedrooms, bathrooms: p.bathrooms, beds: p.beds } });
  return { propertyId: property.id, unitId: unit.id };
}
