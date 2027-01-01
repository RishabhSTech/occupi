import "server-only";
import { findMembership } from "@/lib/auth/guards";
import { readSession } from "@/lib/auth/session";

/**
 * True when the request carries the session of an OWNER of exactly this business. Only then do the
 * public site and its price and availability calls include the sample (practice) homes, so the host
 * can see, and record, a full site while guests still get real homes only.
 */
export async function isSiteOwner(token: string | undefined, slug: string, organizationId: string): Promise<boolean> {
  const session = await readSession(token);
  if (!session) return false;
  const membership = await findMembership(session.userId, slug);
  return membership?.organizationId === organizationId && membership.role === "OWNER";
}
