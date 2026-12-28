import { randomUUID } from "node:crypto";
import type { MembershipRole } from "@prisma/client";
import { adminDb } from "@/lib/db/client";
import type { Actor } from "@/lib/auth/permissions";

const orgIds: string[] = [];
const userIds: string[] = [];

export type TestOrg = {
  organizationId: string;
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
