import "server-only";
import { alertOwners } from "@/lib/alerts/owners";
import { getEntitlements } from "@/lib/billing/entitlements";
import { addDays } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import type { EmailSender } from "@/lib/email/send";
import { loadCredentials } from "./connection";
import type { Extractor } from "./extract";
import { describeImapError, isImapAuthFailure } from "./imap-errors";
import { ingestEmail } from "./ingest";
import type { MailFetcher } from "./types";

const LEASE_MS = 10 * 60 * 1000;
const EVERY_MS = 5 * 60 * 1000;
const FIRST_POLL_DAYS = 30;
const FAILURES_BEFORE_ALERT = 3;

export type PollSummary = { processed: number; needsReview: number; failed: number; skipped: number };
export type PollResult = PollSummary | { skipped: "NOT_DUE" | "LEASED" | "NOT_CONNECTED" | "NOT_IN_PLAN" };

/**
 * One check of one organization's mailbox: take the lease, fetch the OTA emails since the last good
 * check, feed each through the ingestion pipeline (oldest first, each isolated), record the outcome.
 */
export async function pollMailbox(
  organizationId: string,
  deps: { fetcher: MailFetcher; extractor: Extractor; now?: Date; sender?: EmailSender },
): Promise<PollResult> {
  const ctx = { organizationId };
  const now = deps.now ?? new Date();

  // A host who moves to Direct keeps the saved inbox, unread. Moving back to Pro carries on from the last check.
  if (!(await getEntitlements(organizationId, now)).limits.bookingInbox) return { skipped: "NOT_IN_PLAN" };

  const claimed = await withTenant(ctx, async (tx) => {
    const res = await tx.mailboxConnection.updateMany({
      where: { status: "CONNECTED", nextRunAt: { lte: now }, OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }] },
      data: { leaseUntil: new Date(now.getTime() + LEASE_MS) },
    });
    if (res.count > 0) return tx.mailboxConnection.findFirstOrThrow();
    const row = await tx.mailboxConnection.findFirst();
    if (!row || row.status !== "CONNECTED") return "NOT_CONNECTED" as const;
    if (row.leaseUntil && row.leaseUntil > now) return "LEASED" as const;
    return "NOT_DUE" as const;
  });
  if (typeof claimed === "string") return { skipped: claimed };
  const conn = claimed;

  const creds = await loadCredentials(organizationId);
  if (!creds) {
    await withTenant(ctx, (tx) => tx.mailboxConnection.update({ where: { id: conn.id }, data: { leaseUntil: null } }));
    return { skipped: "NOT_CONNECTED" };
  }

  const since = addDays(conn.lastSyncAt ?? addDays(now, -FIRST_POLL_DAYS), -1); // IMAP SINCE works by day
  let emails;
  try {
    emails = await deps.fetcher.fetchNew(creds, since);
  } catch (error) {
    const reason = describeImapError(error);
    if (isImapAuthFailure(error)) {
      await withTenant(ctx, (tx) =>
        tx.mailboxConnection.update({
          where: { id: conn.id },
          data: { status: "ERROR", lastError: reason, consecutiveFailures: { increment: 1 }, leaseUntil: null },
        }),
      );
      await alertOwners(
        organizationId,
        "Your mailbox could not be read",
        `Occupi could not sign in to ${conn.email}: ${reason}. Booking emails are not being imported. Open Integrations and reconnect the mailbox with the current password.`,
        deps.sender,
        { severity: "WARNING", path: "/admin/integrations" },
      );
    } else {
      const updated = await withTenant(ctx, (tx) =>
        tx.mailboxConnection.update({
          where: { id: conn.id },
          data: { lastError: reason, consecutiveFailures: { increment: 1 }, leaseUntil: null, nextRunAt: new Date(now.getTime() + EVERY_MS) },
        }),
      );
      if (updated.consecutiveFailures === FAILURES_BEFORE_ALERT) {
        await alertOwners(
          organizationId,
          "Your mailbox is not reachable",
          `Occupi could not reach ${conn.email} (${conn.imapHost}) ${FAILURES_BEFORE_ALERT} times in a row: ${reason}. It keeps retrying automatically.`,
          deps.sender,
          { severity: "WARNING", path: "/admin/integrations" },
        );
      }
    }
    return { processed: 0, needsReview: 0, failed: 0, skipped: 0 };
  }

  const summary: PollSummary = { processed: 0, needsReview: 0, failed: 0, skipped: 0 };
  for (const email of [...emails].sort((x, y) => x.receivedAt.getTime() - y.receivedAt.getTime())) {
    try {
      const outcome = await ingestEmail(organizationId, email, { extractor: deps.extractor, now, sender: deps.sender });
      if (outcome.status === "PROCESSED") summary.processed++;
      else if (outcome.status === "NEEDS_REVIEW") summary.needsReview++;
      else if (outcome.status === "FAILED") summary.failed++;
      else summary.skipped++;
    } catch (error) {
      summary.failed++;
      console.error("[mailbox] could not process one email", error instanceof Error ? error.message : "unknown error");
    }
  }

  await withTenant(ctx, (tx) =>
    tx.mailboxConnection.update({
      where: { id: conn.id },
      data: { lastSyncAt: now, consecutiveFailures: 0, lastError: null, status: "CONNECTED", leaseUntil: null, nextRunAt: new Date(now.getTime() + EVERY_MS) },
    }),
  );
  return summary;
}
