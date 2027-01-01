import { type NextRequest, NextResponse } from "next/server";
import { submitEnquiry } from "@/lib/site/enquiry";
import { createRateLimiter } from "@/lib/site/rate-limit";
import { publicContext } from "@/lib/site/request";

const MAX_BODY = 8 * 1024;
// A business accepts 20 requests an hour in all, so one sender must not be able to use them up (per server instance).
const perSender = createRateLimiter({ limit: 10, windowMs: 3_600_000 });

export async function POST(request: NextRequest) {
  const ctx = await publicContext(request);
  if ("response" in ctx) return ctx.response;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (ip && !perSender(`${ctx.organizationId}:${ip}`)) return NextResponse.json({ error: "TOO_MANY_REQUESTS" }, { status: 429 });
  const text = await request.text();
  if (text.length > MAX_BODY) return NextResponse.json({ error: "TOO_LARGE" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  const result = await submitEnquiry(ctx.organizationId, body as Record<string, unknown>);
  if (result.ok || result.reason === "DUPLICATE") return NextResponse.json({ ok: true });
  if (result.reason === "NOT_FOUND") return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (result.reason === "RATE_LIMITED") return NextResponse.json({ error: "TOO_MANY_REQUESTS" }, { status: 429 });
  return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
}
