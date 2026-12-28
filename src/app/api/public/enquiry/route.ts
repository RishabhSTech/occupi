import { type NextRequest, NextResponse } from "next/server";
import { submitEnquiry } from "@/lib/site/enquiry";
import { publicContext } from "@/lib/site/request";

const MAX_BODY = 8 * 1024;

export async function POST(request: NextRequest) {
  const ctx = await publicContext(request);
  if ("response" in ctx) return ctx.response;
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
