import "server-only";
import { z } from "zod";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { getEntitlementsTx, LimitError } from "@/lib/billing/entitlements";
import { assertWithinLimit } from "@/lib/billing/limits";
import { withTenant } from "@/lib/db/tenant";

const schema = z.object({ email: z.string().trim().toLowerCase().pipe(z.email()), role: z.enum(["MANAGER", "STAFF", "OWNER_PORTAL"]) });

/** Owner-only. Adds an existing or new user to the organization, inside the plan's member and portal limits. */
export async function addMember(actor: Actor, input: { email: string; role: "MANAGER" | "STAFF" | "OWNER_PORTAL" }): Promise<void> {
  assertCan(actor, "members:write");
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new Error("Enter a valid email and a role.");
  await withTenant(actor, async (tx) => {
    await assertWithinLimit(tx, actor.organizationId, "teamMembers");
    if (parsed.data.role === "OWNER_PORTAL" && !(await getEntitlementsTx(tx, actor.organizationId)).limits.ownerPortal) throw new LimitError("ownerPortal");
    const user = (await tx.user.findUnique({ where: { email: parsed.data.email } })) ?? (await tx.user.create({ data: { email: parsed.data.email } }));
    if (await tx.membership.findUnique({ where: { organizationId_userId: { organizationId: actor.organizationId, userId: user.id } } })) {
      throw new Error("That person is already a member.");
    }
    await tx.membership.create({ data: { organizationId: actor.organizationId, userId: user.id, role: parsed.data.role } });
  });
}
