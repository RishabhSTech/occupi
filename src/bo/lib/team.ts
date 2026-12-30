import "server-only";
import { cache } from "react";
import { currentMembership, db } from "@/bo/lib/db";
import { roleFor } from "@/bo/lib/auth/roles";
import type { RoleName } from "@/bo/lib/types";
import { LimitError } from "@/lib/billing/entitlements";
import { assertWithinLimit } from "@/lib/billing/limits";
import { db as appDb } from "@/lib/db/client";

export type TeamMember = { id: string; membershipId: string; name: string; email: string | null; phone: string | null; role: RoleName; createdAt: Date };

/**
 * The people of the current business. Always filtered by organization: row-level
 * security also lets a person see their own memberships elsewhere.
 */
export const teamMembers = cache(async (): Promise<TeamMember[]> => {
  const current = await currentMembership();
  if (!current) return [];
  const rows = await db.membership.findMany({
    where: { organizationId: current.organizationId },
    include: { user: { select: { id: true, name: true, email: true, phone: true } } },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((m) => ({
    id: m.user.id,
    membershipId: m.id,
    name: m.user.name || m.user.email?.split("@")[0] || m.user.phone || "Team member",
    email: m.user.email,
    phone: m.user.phone,
    role: roleFor(m.role),
    createdAt: m.createdAt,
  }));
});

/** True when this person belongs to the current business, so work can be given to them. */
export async function isTeamMember(userId: string): Promise<boolean> {
  return (await teamMembers()).some((m) => m.id === userId);
}

export class TeamError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

type NewMember = { name: string; email: string | null; phone: string | null; role: "MANAGER" | "STAFF" | "CLEANER" };

/** Adds a person to the current business, inside the plan's limit. Someone who already uses Occupi keeps their own details. */
export async function addTeamMember(input: NewMember): Promise<{ id: string }> {
  const current = await currentMembership();
  if (!current) throw new TeamError("Sign in again.", 401);
  const email = input.email?.trim().toLowerCase() || null;
  const phone = input.phone?.trim() || null;
  if (!email && !phone) throw new TeamError("Add an email or a phone number.");
  // app_user has no row-level security; only the id of a matching person is used here.
  const found =
    (email ? await appDb.user.findUnique({ where: { email }, select: { id: true } }) : null) ??
    (phone ? await appDb.user.findUnique({ where: { phone }, select: { id: true } }) : null);
  try {
    return await db.$transaction(async (tx) => {
      await assertWithinLimit(tx, current.organizationId, "teamMembers");
      const user = found ?? (await tx.user.create({ data: { name: input.name.trim(), email, phone }, select: { id: true } }));
      const already = await tx.membership.findFirst({ where: { organizationId: current.organizationId, userId: user.id }, select: { id: true } });
      if (already) throw new TeamError("That person is already on your team.", 409);
      await tx.membership.create({ data: { organizationId: current.organizationId, userId: user.id, role: input.role } });
      return user;
    });
  } catch (error) {
    if (error instanceof LimitError) throw new TeamError("Your plan's team limit is reached. See Billing.", 402);
    throw error;
  }
}

/** Changes a person's job, or removes them when `role` is null. The owner cannot be changed here. */
export async function changeTeamMember(userId: string, role: "MANAGER" | "STAFF" | "CLEANER" | null): Promise<void> {
  const current = await currentMembership();
  if (!current) throw new TeamError("Sign in again.", 401);
  const membership = await db.membership.findFirst({ where: { organizationId: current.organizationId, userId }, select: { id: true, role: true } });
  if (!membership) throw new TeamError("That person is not on your team.", 404);
  if (membership.role === "OWNER") throw new TeamError("The owner cannot be changed or removed.", 409);
  if (role) await db.membership.update({ where: { id: membership.id }, data: { role } });
  else await db.membership.delete({ where: { id: membership.id } });
}
