import "server-only";
import { NextResponse } from "next/server";
import { hasPassword } from "@/lib/auth/password";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";
import { isPlatformAdmin } from "@/lib/platform/guard";

/** The session cookie plus where to send the user next, after any way of signing in. */
export async function signedInResponse(userId: string, options: { emailVerified?: boolean; extra?: Record<string, unknown> } = {}) {
  // A user who belongs to exactly one organization lands in it directly.
  const organizations = await withTenant({ userId }, (tx) => tx.organization.findMany());
  const only = organizations.length === 1 ? organizations[0] : null;
  const [user, password] = await Promise.all([db.user.findUnique({ where: { id: userId }, select: { email: true } }), hasPassword(userId)]);
  const token = await createSession({ userId, activeOrganizationId: only?.id, emailVerified: options.emailVerified });

  const response = NextResponse.json({ ...options.extra, organizationSlug: only?.slug ?? null, hasPassword: password, platformAdmin: isPlatformAdmin(user?.email) });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return response;
}
