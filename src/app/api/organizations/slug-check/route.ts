import { type NextRequest, NextResponse } from "next/server";
import { readSession, SESSION_COOKIE } from "@/lib/auth/session";
import { createRateLimiter } from "@/lib/site/rate-limit";
import { checkSlug } from "@/lib/tenancy/slug-check";

const allow = createRateLimiter({ limit: 30, windowMs: 60_000 });

export async function GET(request: NextRequest) {
  const session = await readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  if (!allow(session.userId)) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  return NextResponse.json(await checkSlug(request.nextUrl.searchParams.get("slug") ?? ""));
}
