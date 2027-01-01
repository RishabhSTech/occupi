import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { sendMonthlyStatements } from "@/lib/jobs/statements";
import { runTick } from "@/lib/jobs/tick";
import { anthropicExtractor } from "@/lib/mailbox/extract";
import { imapFetcher } from "@/lib/mailbox/imap";
import { anthropicKey } from "@/lib/platform/settings";

const digest = (value: string) => createHash("sha256").update(value).digest();

async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Cron is not configured" }, { status: 503 });
  const header = req.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!given || !timingSafeEqual(digest(given), digest(secret))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const key = await anthropicKey();
  const result = await runTick({ fetcher: imapFetcher, extractor: key ? anthropicExtractor(key) : null });
  const statements = await sendMonthlyStatements();
  return NextResponse.json({ ...result, statements: statements.sent, errors: result.errors + statements.errors });
}

export const GET = handle;
export const POST = handle;
