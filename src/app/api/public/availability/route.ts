import { type NextRequest, NextResponse } from "next/server";
import { addDays, toISODate, todayIST } from "@/lib/dates";
import { publicBlockedDates } from "@/lib/site/availability";
import { failure, publicContext } from "@/lib/site/request";

export async function GET(request: NextRequest) {
  const ctx = await publicContext(request);
  if ("response" in ctx) return ctx.response;
  const q = request.nextUrl.searchParams;
  const today = todayIST();
  const result = await publicBlockedDates(
    ctx.organizationId,
    q.get("property") ?? "",
    q.get("from") ?? toISODate(today),
    q.get("to") ?? toISODate(addDays(today, 365)),
    { samples: ctx.samples },
  );
  if (!result.ok) return failure(result.reason);
  return NextResponse.json({ blockedDates: result.data });
}
