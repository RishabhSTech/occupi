import "server-only";
import { adminDb } from "@/lib/db/client";

export type DueWork = {
  feeds: { organizationId: string; feedId: string }[];
  mailboxes: { organizationId: string }[];
};

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Which organizations have work due. This is the ONE place outside tests that reads across organizations
 * (with the owner connection): it returns ids only, and every item is then processed inside its own
 * organization's row-level-security context.
 */
export async function listDue(now: Date, limit: number): Promise<DueWork> {
  const free = [{ leaseUntil: null }, { leaseUntil: { lt: now } }];
  const [feeds, mailboxes] = await Promise.all([
    adminDb.calendarFeed.findMany({
      where: { status: { not: "PAUSED" }, nextRunAt: { lte: now }, OR: free },
      orderBy: { nextRunAt: "asc" },
      take: limit,
      select: { id: true, organizationId: true },
    }),
    adminDb.mailboxConnection.findMany({
      // Direct has no booking inbox: left out here so a saved one never takes a place in the batch.
      where: {
        status: "CONNECTED", nextRunAt: { lte: now }, OR: free,
        organization: { OR: [{ subscription: { is: null } }, { subscription: { is: { tier: "PRO" } } }] },
      },
      orderBy: { nextRunAt: "asc" },
      take: limit,
      select: { organizationId: true },
    }),
  ]);
  // Oldest-due items are always in the batch; the order within it is shuffled so no organization always goes first.
  return {
    feeds: shuffle(feeds.map((f) => ({ organizationId: f.organizationId, feedId: f.id }))),
    mailboxes: shuffle(mailboxes.map((m) => ({ organizationId: m.organizationId }))),
  };
}

/** Which businesses still need the email for `month` (YYYY-MM). Ids only, like the scan above. */
export async function listStatementDue(month: string, limit: number): Promise<string[]> {
  const found = await adminDb.organization.findMany({
    where: { status: "ACTIVE", statementEmail: true, statementSentMonth: { lt: month } },
    orderBy: { statementSentMonth: "asc" },
    take: limit,
    select: { id: true },
  });
  return found.map((o) => o.id);
}
