import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyOtp } from "@/lib/auth/otp";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { withTenant } from "@/lib/db/tenant";
import { isPlatformAdmin } from "@/lib/platform/guard";

const Body = z.object({ email: z.string(), code: z.string() });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });

  const result = await verifyOtp(body.data.email, body.data.code);
  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: result.reason === "TOO_MANY_ATTEMPTS" ? 429 : 400 });
  }

  // A user who belongs to exactly one organization lands in it directly.
  const organizations = await withTenant({ userId: result.userId }, (tx) => tx.organization.findMany());
  const only = organizations.length === 1 ? organizations[0] : null;
  const token = await createSession({
    userId: result.userId,
    activeOrganizationId: only?.id,
  });

  const response = NextResponse.json({
    isNewUser: result.isNewUser,
    organizationSlug: only?.slug ?? null,
    platformAdmin: isPlatformAdmin(body.data.email),
  });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return response;
}
