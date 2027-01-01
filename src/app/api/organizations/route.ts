import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { alertAfterResponse, alertNewBusiness } from "@/lib/alerts/signups";
import { createSession, readSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { createOrganization } from "@/lib/tenancy/create-organization";
import { ACTIVE_ORG_COOKIE, activeOrgCookieOptions } from "@/lib/tenancy/paths";

const Body = z.object({ name: z.string(), slug: z.string(), referralCode: z.string().optional(), plan: z.enum(["DIRECT", "PRO"]).optional() });

export async function POST(request: NextRequest) {
  const session = await readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });

  const { plan, ...details } = body.data;
  const result = await createOrganization({ userId: session.userId, ...details, tier: plan });
  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: result.reason === "SLUG_TAKEN" ? 409 : 400 });
  }

  alertAfterResponse(() => alertNewBusiness({ userId: session.userId, name: body.data.name, slug: result.slug }));

  const token = await createSession({ userId: session.userId, activeOrganizationId: result.organizationId });
  const response = NextResponse.json({ slug: result.slug }, { status: 201 });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  response.cookies.set(ACTIVE_ORG_COOKIE, result.slug, activeOrgCookieOptions());
  return response;
}
