import "server-only";
import { syncFeed, type SyncDeps } from "@/lib/ical/feeds";
import type { Extractor } from "@/lib/mailbox/extract";
import { pollMailbox } from "@/lib/mailbox/poll";
import type { MailFetcher } from "@/lib/mailbox/types";
import { listDue } from "./due";

export type TickDeps = {
  fetcher: MailFetcher;
  /** Null when no AI key is configured: feeds still sync, mailboxes wait. */
  extractor: Extractor | null;
  fetchText?: SyncDeps["fetchText"];
  now?: Date;
  limit?: number;
};

export type TickResult = { feeds: number; mailboxes: number; errors: number };

/** Runs whatever is due, each item inside its own organization. One failing item never stops the rest. */
export async function runTick(deps: TickDeps): Promise<TickResult> {
  const now = deps.now ?? new Date();
  const due = await listDue(now, deps.limit ?? 50);
  const result: TickResult = { feeds: 0, mailboxes: 0, errors: 0 };

  for (const f of due.feeds) {
    try {
      await syncFeed({ organizationId: f.organizationId, feedId: f.feedId }, { fetchText: deps.fetchText, now });
      result.feeds++;
    } catch (error) {
      result.errors++;
      console.error("[tick] feed sync failed", error instanceof Error ? error.message : "unknown error");
    }
  }

  if (!deps.extractor) {
    if (due.mailboxes.length > 0) console.warn("[tick] mailboxes are due but no AI key is set (platform panel, System); skipping them");
    return result;
  }
  for (const m of due.mailboxes) {
    try {
      await pollMailbox(m.organizationId, { fetcher: deps.fetcher, extractor: deps.extractor, now });
      result.mailboxes++;
    } catch (error) {
      result.errors++;
      console.error("[tick] mailbox poll failed", error instanceof Error ? error.message : "unknown error");
    }
  }
  return result;
}
