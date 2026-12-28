import { NextRequest } from "next/server";
import { buildExportFeed, resolveExportToken } from "@/lib/ical/export";

// Best-effort limit per token (per server instance): 60 requests a minute.
const hits = new Map<string, { count: number; resetAt: number }>();
const LIMIT = 60;

function limited(token: string, now: number): boolean {
  if (hits.size > 10_000) hits.clear();
  const entry = hits.get(token);
  if (!entry || entry.resetAt <= now) {
    hits.set(token, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  entry.count++;
  return entry.count > LIMIT;
}

const notFound = () => new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });

export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token: raw } = await params;
  const token = raw.replace(/\.ics$/i, "");
  const target = await resolveExportToken(token);
  if (!target) return notFound();
  if (limited(token, Date.now())) return new Response("Too many requests", { status: 429, headers: { "retry-after": "60" } });
  const body = await buildExportFeed(target.organizationId, target.unitId, target.source, new Date());
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
