import { type NextRequest, NextResponse } from "next/server";
import { publicQuote } from "@/lib/site/availability";
import { failure, publicContext } from "@/lib/site/request";

export async function GET(request: NextRequest) {
  const ctx = await publicContext(request);
  if ("response" in ctx) return ctx.response;
  const q = request.nextUrl.searchParams;
  const guests = Number(q.get("guests") ?? "1");
  const result = await publicQuote(ctx.organizationId, q.get("property") ?? "", q.get("checkIn"), q.get("checkOut"), guests, new Date(), { samples: ctx.samples });
  if (!result.ok) return failure(result.reason);
  return NextResponse.json({ quote: result.data });
}
