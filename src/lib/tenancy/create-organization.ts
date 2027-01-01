import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { withTenant } from "@/lib/db/tenant";
import { validateSlug } from "@/lib/tenancy/slug";

export type CreateOrganizationResult =
  | { ok: true; organizationId: string; slug: string }
  | { ok: false; reason: "SLUG_INVALID" | "SLUG_TAKEN" | "NAME_EMPTY" | "NAME_TOO_LONG" };

/**
 * Creates a business and makes `userId` its OWNER, atomically. The id is chosen
 * up front and also set as the transaction's organization context: Postgres
 * checks the new row against the SELECT policy for INSERT ... RETURNING, and the
 * creator is not a member until the second insert.
 */
export async function createOrganization(input: {
  userId: string;
  name: string;
  slug: string;
  referralCode?: string;
  /** The plan picked at sign-up; Pro when nothing was picked. */
  tier?: "DIRECT" | "PRO";
}): Promise<CreateOrganizationResult> {
  const name = input.name.trim();
  if (!name) return { ok: false, reason: "NAME_EMPTY" };
  // The same limit the branding form holds the name to, or that form could not be saved later.
  if (name.length > 80) return { ok: false, reason: "NAME_TOO_LONG" };

  const checked = validateSlug(input.slug);
  if (!checked.ok) return { ok: false, reason: "SLUG_INVALID" };

  const organizationId = randomUUID();
  try {
    await withTenant({ userId: input.userId, organizationId }, async (tx) => {
      let referredById: string | null = null;
      if (input.referralCode && /^[A-Za-z0-9]{6,12}$/.test(input.referralCode)) {
        const [row] = await tx.$queryRaw<{ id: string | null }[]>`select referrer_for(${input.referralCode}, ${input.userId}) as id`;
        referredById = row?.id ?? null;
      }
      // Guests need an address to reply to; the host can change it in Settings.
      const user = await tx.user.findUnique({ where: { id: input.userId }, select: { email: true } });
      await tx.organization.create({ data: { id: organizationId, slug: checked.slug, name, referredById, contactEmail: user?.email ?? "" } });
      await tx.membership.create({ data: { organizationId, userId: input.userId, role: "OWNER" } });
      // No row means Pro, so only Direct needs writing down.
      if (input.tier === "DIRECT") await tx.subscription.create({ data: { organizationId, plan: "FREE", status: "ACTIVE", tier: "DIRECT" } });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, reason: "SLUG_TAKEN" };
    }
    throw error;
  }
  return { ok: true, organizationId, slug: checked.slug };
}
