import "server-only";
import { currentMembership } from "@/bo/lib/db";
import type { Actor } from "@/lib/auth/permissions";

/** The same person, as Occupi's booking and property services expect them. */
export async function currentActor(): Promise<Actor> {
  const m = await currentMembership();
  if (!m) throw new Error("No business is selected for this request.");
  return { userId: m.userId, organizationId: m.organizationId, role: m.role };
}
