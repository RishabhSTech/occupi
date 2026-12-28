import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { assertCan } from "@/lib/auth/permissions";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { removeFeed, syncFeed } from "@/lib/ical/feeds";

type Ctx = { params: Promise<{ id: string }> };

// Best-effort, per server instance: a manual sync of one feed at most once a minute.
const lastManualSync = new Map<string, number>();

export async function DELETE(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    await removeFeed(auth.actor, (await params).id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  if (!z.object({ action: z.literal("sync") }).safeParse(await readJson(request)).success) {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }
  try {
    assertCan(auth.actor, "property:write");
    const { id } = await params;
    const key = `${auth.actor.organizationId}:${id}`;
    const last = lastManualSync.get(key) ?? 0;
    if (Date.now() - last < 60_000) return NextResponse.json({ error: "TOO_MANY_REQUESTS" }, { status: 429 });
    if (lastManualSync.size > 5000) lastManualSync.clear();
    lastManualSync.set(key, Date.now());
    const result = await syncFeed({ organizationId: auth.actor.organizationId, feedId: id });
    if (!result.ok && result.error === "Feed not found") return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    return NextResponse.json({ result });
  } catch (error) {
    return errorResponse(error);
  }
}
