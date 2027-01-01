import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { currentMembership } from "@/bo/lib/db";
import { roleFor } from "@/bo/lib/auth/roles";
import type { RoleName } from "@/bo/lib/types";
import { db as appDb } from "@/lib/db/client";

export type BackOfficeUser = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: RoleName;
  organizationId: string;
};

/** The signed-in team member of the business this request is about, or a redirect. */
export const getCurrentAdminUser = cache(async (): Promise<{ user: BackOfficeUser }> => {
  const membership = await currentMembership();
  // /start sends a signed-out visitor to /signin, and everyone else to a place they can open.
  if (!membership) redirect("/start");
  // app_user has no row-level security; the id comes from the verified session.
  const person = await appDb.user.findUniqueOrThrow({
    where: { id: membership.userId },
    select: { id: true, name: true, email: true, phone: true },
  });
  const role = roleFor(membership.role);
  if (role === "OWNER") redirect("/start");
  return {
    user: {
      ...person,
      name: person.name || person.email?.split("@")[0] || "You",
      role,
      organizationId: membership.organizationId,
    },
  };
});

/** Page guard: sends anyone outside `roles` back to the admin home. */
export async function requireAdminRole(roles: RoleName[]) {
  const result = await getCurrentAdminUser();
  if (!roles.includes(result.user.role)) redirect("/admin");
  return result;
}
