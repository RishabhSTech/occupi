/**
 * When a host opens the dashboard, read their own inbox and calendars if they are due, so bookings show
 * up without waiting for the daily job. Runs after the page has been sent.
 */
import "server-only";
import { after } from "next/server";
import { withTenant } from "@/lib/db/tenant";
import { syncFeed } from "@/lib/ical/feeds";
import { anthropicExtractor, type Extractor } from "@/lib/mailbox/extract";
import { imapFetcher } from "@/lib/mailbox/imap";
import { pollMailbox } from "@/lib/mailbox/poll";
import type { MailFetcher } from "@/lib/mailbox/types";
import { anthropicKey } from "@/lib/platform/settings";
import type { SyncDeps } from "@/lib/ical/feeds";

const FEEDS_PER_OPEN = 10;

export type OnOpenDeps = { fetcher?: MailFetcher; extractor?: Extractor | null; fetchText?: SyncDeps["fetchText"]; now?: Date };

export async function syncOnOpen(organizationId: string, deps: OnOpenDeps = {}): Promise<void> {
  const now = deps.now ?? new Date();
  const due = await withTenant({ organizationId }, async (tx) => ({
    feeds: await tx.calendarFeed.findMany({
      where: { status: { not: "PAUSED" }, nextRunAt: { lte: now }, OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }] },
      orderBy: { nextRunAt: "asc" },
      take: FEEDS_PER_OPEN,
      select: { id: true },
    }),
    mailbox: await tx.mailboxConnection.count({ where: { status: "CONNECTED", nextRunAt: { lte: now } } }),
  }));

  // Mail first: a booking read from its email carries the guest's name and money, a calendar block does not.
  if (due.mailbox > 0) {
    let extractor = deps.extractor;
    if (extractor === undefined) {
      const key = await anthropicKey();
      extractor = key ? anthropicExtractor(key) : null;
    }
    if (extractor) await attempt("mailbox", () => pollMailbox(organizationId, { fetcher: deps.fetcher ?? imapFetcher, extractor, now }));
  }
  for (const feed of due.feeds) {
    await attempt("calendar", () => syncFeed({ organizationId, feedId: feed.id }, { fetchText: deps.fetchText, now }));
  }
}

/** Queues the check for after the page is sent. */
export function syncAfterResponse(organizationId: string): void {
  try {
    after(() => syncOnOpen(organizationId).catch((error) => console.error("[on-open]", error instanceof Error ? error.message : "unknown error")));
  } catch {
    // Rendered outside a request (tests): there is no response to run after.
  }
}

async function attempt(what: string, run: () => Promise<unknown>) {
  try {
    await run();
  } catch (error) {
    console.error(`[on-open] ${what} check failed`, error instanceof Error ? error.message : "unknown error");
  }
}
