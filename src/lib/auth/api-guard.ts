import "server-only";
import { LimitError } from "@/lib/billing/entitlements";
import { type NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { findMembership } from "@/lib/auth/guards";
import { ForbiddenError, NotFoundError, type Actor } from "@/lib/auth/permissions";
import { readSession, SESSION_COOKIE } from "@/lib/auth/session";
import { GuestConflictError, InventoryConflictError } from "@/lib/booking/reservations";
import { ORG_SLUG_HEADER } from "@/lib/tenancy/request-headers";

export type AuthResult = { ok: true; actor: Actor } | { ok: false; response: NextResponse };

/**
 * Route-handler auth: the session cookie plus the organization the proxy named in
 * x-org-slug (from the business cookie or the host). 401 when signed out; 403
 * when not a member or when no organization is named.
 */
export async function authenticateRequest(request: NextRequest): Promise<AuthResult> {
  const session = await readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return { ok: false, response: NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 }) };
  const slug = request.headers.get(ORG_SLUG_HEADER);
  const membership = slug ? await findMembership(session.userId, slug) : null;
  if (!membership || membership.role === "CLEANER") return { ok: false, response: NextResponse.json({ error: "FORBIDDEN" }, { status: 403 }) };
  return { ok: true, actor: { userId: membership.userId, organizationId: membership.organizationId, role: membership.role } };
}

/**
 * Maps service errors to responses. Only a plain `Error` (a business-rule
 * message the services throw on purpose) is shown to the caller as a 400;
 * database and unknown errors become a generic 500.
 */
export function errorResponse(error: unknown): NextResponse {
  if (error instanceof ForbiddenError) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  if (error instanceof NotFoundError) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (error instanceof InventoryConflictError || error instanceof GuestConflictError) {
    return NextResponse.json({ error: "CONFLICT", message: error.message }, { status: 409 });
  }
  if (error instanceof LimitError) return NextResponse.json({ error: "LIMIT_REACHED", limit: error.limit }, { status: 402 });
  if (error instanceof ZodError) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  if (error instanceof Error && error.constructor === Error) {
    return NextResponse.json({ error: "INVALID_REQUEST", message: error.message }, { status: 400 });
  }
  console.error("Unhandled API error", error);
  return NextResponse.json({ error: "INTERNAL" }, { status: 500 });
}

/** Parses a request body as JSON; null when it is not valid JSON. */
export async function readJson(request: NextRequest): Promise<unknown> {
  return request.json().catch(() => null);
}
