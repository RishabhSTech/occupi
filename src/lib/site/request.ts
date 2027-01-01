import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import { ORG_SLUG_HEADER } from "@/lib/tenancy/request-headers";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { isSiteOwner } from "./preview";
import { resolvePublicOrg } from "./public";
import { createRateLimiter } from "./rate-limit";

const allow = createRateLimiter({ limit: 60, windowMs: 60_000 });

export const notFound = () => NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

export function clientIp(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** The public organization for this request (from the Host-derived header only) or the response to return. */
export async function publicContext(request: NextRequest): Promise<{ organizationId: string; samples: boolean } | { response: NextResponse }> {
  const slug = request.headers.get(ORG_SLUG_HEADER);
  const org = slug ? await resolvePublicOrg(slug) : null;
  if (!org) return { response: notFound() };
  if (!allow(`${slug}:${clientIp(request)}`)) return { response: NextResponse.json({ error: "TOO_MANY_REQUESTS" }, { status: 429 }) };
  const samples = await isSiteOwner(request.cookies.get(SESSION_COOKIE)?.value, slug!, org.organizationId);
  return { organizationId: org.organizationId, samples };
}

export function failure(reason: "NOT_FOUND" | "INVALID"): NextResponse {
  return reason === "NOT_FOUND" ? notFound() : NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
}
