import "server-only";
import { Prisma, type BookingSource } from "@prisma/client";
import { z } from "zod";
import { alertOwners } from "@/lib/alerts/owners";
import { assertCan, NotFoundError, type Actor } from "@/lib/auth/permissions";
import { addDays, eachNight, MAX_BLOCK_NIGHTS, parseISODate, toISODate, toUTCDate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import type { EmailSender } from "@/lib/email/send";
import { parseIcs } from "@/lib/ical/ics";
import { assertSafeUrl, safeFetchText } from "@/lib/net/safe-fetch";
import { decryptForOrg, encryptForOrg } from "@/lib/secrets/crypto";

export type SyncResult =
  | { ok: true; added: number; removed: number; conflicts: number; events: number }
  | { ok: false; error: string };

/** What a calendar-sync backend must do. iCal is the only implementation today; a channel manager could be another. */
export interface CalendarSync {
  syncFeed(feedId: string): Promise<SyncResult>;
}

export const OTA_LABELS: Record<BookingSource, string> = {
  DIRECT: "Direct",
  AIRBNB: "Airbnb",
  BOOKING_COM: "Booking.com",
  AGODA: "Agoda",
  OTHER: "another site",
};

const LEASE_MS = 10 * 60 * 1000;
const OK_INTERVAL_MS = 20 * 60 * 1000;
const FAILURES_BEFORE_ALERT = 3;

const addSchema = z.object({
  unitId: z.string().min(1),
  source: z.enum(["AIRBNB", "BOOKING_COM", "AGODA", "OTHER"]),
  url: z.string().trim().min(1).max(2000),
});

export async function addFeed(actor: Actor, input: z.input<typeof addSchema>): Promise<{ id: string }> {
  assertCan(actor, "property:write");
  const data = addSchema.parse(input);
  assertSafeUrl(data.url);
  try {
    return await withTenant(actor, async (tx) => {
      const unit = await tx.unit.findUnique({ where: { id: data.unitId }, select: { id: true, property: { select: { isSample: true } } } });
      if (!unit) throw new NotFoundError("Unit");
      if (unit.property.isSample) throw new Error("Sample data cannot be connected to a calendar.");
      const feed = await tx.calendarFeed.create({
        data: {
          organizationId: actor.organizationId,
          unitId: data.unitId,
          source: data.source,
          urlEncrypted: encryptForOrg(actor.organizationId, data.url),
        },
        select: { id: true },
      });
      return feed;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new Error("This unit already has a feed for that site.");
    }
    throw error;
  }
}

export async function removeFeed(actor: Actor, feedId: string): Promise<void> {
  assertCan(actor, "property:write");
  await withTenant(actor, async (tx) => {
    const res = await tx.calendarFeed.deleteMany({ where: { id: feedId } });
    if (res.count === 0) throw new NotFoundError("Feed");
  });
}

export type FeedSummary = {
  id: string;
  unitId: string;
  unitName: string;
  propertyId: string;
  source: BookingSource;
  host: string;
  status: "OK" | "ERROR" | "PAUSED";
  lastSyncedAt: Date | null;
  lastError: string | null;
  consecutiveFailures: number;
  lastEventCount: number;
  conflictCount: number;
};

/** Feeds for the organization (or one property). Only the host name of the URL is returned, never the URL. */
export async function listFeeds(actor: Actor, propertyId?: string): Promise<FeedSummary[]> {
  assertCan(actor, "property:read");
  return withTenant(actor, async (tx) => {
    const feeds = await tx.calendarFeed.findMany({
      where: propertyId ? { unit: { propertyId } } : {},
      include: { unit: { select: { name: true, propertyId: true } } },
      orderBy: { createdAt: "asc" },
    });
    return feeds.map((f) => {
      let host = "";
      try {
        host = new URL(decryptForOrg(actor.organizationId, f.urlEncrypted)).hostname;
      } catch {
        host = "";
      }
      return {
        id: f.id,
        unitId: f.unitId,
        unitName: f.unit.name,
        propertyId: f.unit.propertyId,
        source: f.source,
        host,
        status: f.status,
        lastSyncedAt: f.lastSyncedAt,
        lastError: f.lastError,
        consecutiveFailures: f.consecutiveFailures,
        lastEventCount: f.lastEventCount,
        conflictCount: f.conflictCount,
      };
    });
  });
}

export type SyncDeps = {
  fetchText?: (url: string) => Promise<string>;
  now?: Date;
  sender?: EmailSender;
};

function backoffMs(failures: number): number {
  return Math.min(15 * 60 * 1000 * 2 ** Math.max(0, failures - 1), 6 * 60 * 60 * 1000);
}

/** One import sync of one feed. Never throws for feed problems: they are recorded on the feed and returned. */
export async function syncFeed(ref: { organizationId: string; feedId: string }, deps: SyncDeps = {}): Promise<SyncResult> {
  const { organizationId, feedId } = ref;
  const now = deps.now ?? new Date();
  const ctx = { organizationId };

  const claimed = await withTenant(ctx, async (tx) => {
    const res = await tx.calendarFeed.updateMany({
      where: { id: feedId, OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }] },
      data: { leaseUntil: new Date(now.getTime() + LEASE_MS) },
    });
    if (res.count === 0) {
      const exists = await tx.calendarFeed.findUnique({ where: { id: feedId }, select: { id: true } });
      return exists ? ("LEASED" as const) : ("MISSING" as const);
    }
    return tx.calendarFeed.findUniqueOrThrow({ where: { id: feedId }, include: { unit: { select: { name: true } } } });
  });
  if (claimed === "MISSING") return { ok: false, error: "Feed not found" };
  if (claimed === "LEASED") return { ok: false, error: "Sync already running" };
  const feed = claimed;
  const label = OTA_LABELS[feed.source];

  let events: ReturnType<typeof parseIcs>;
  try {
    const url = decryptForOrg(organizationId, feed.urlEncrypted);
    const text = await (deps.fetchText ?? ((u: string) => safeFetchText(u)))(url);
    events = parseIcs(text);
  } catch (error) {
    const message = (error instanceof Error ? error.message : "Unknown error").slice(0, 200);
    const failures = feed.consecutiveFailures + 1;
    await withTenant(ctx, (tx) =>
      tx.calendarFeed.update({
        where: { id: feedId },
        data: {
          status: "ERROR",
          lastError: message,
          consecutiveFailures: failures,
          leaseUntil: null,
          nextRunAt: new Date(now.getTime() + backoffMs(failures)),
        },
      }),
    );
    if (failures === FAILURES_BEFORE_ALERT) {
      await alertOwners(
        organizationId,
        `Calendar sync is failing: ${label} (${feed.unit.name})`,
        `We could not read the ${label} calendar for ${feed.unit.name} ${FAILURES_BEFORE_ALERT} times in a row: ${message}. Your existing blocked dates are unchanged. Check the calendar link in Integrations.`,
        deps.sender,
        { severity: "WARNING", path: "/admin/integrations" },
      );
    }
    return { ok: false, error: message };
  }

  const cutoff = addDays(toUTCDate(now), -1);
  const wanted = new Map<string, Date>();
  for (const e of events) {
    const start = parseISODate(e.start) < cutoff ? cutoff : parseISODate(e.start);
    for (const night of eachNight(start, parseISODate(e.end)).slice(0, MAX_BLOCK_NIGHTS)) wanted.set(toISODate(night), night);
  }

  const outcome = await withTenant(ctx, async (tx) => {
    const own = await tx.inventoryNight.findMany({ where: { feedId }, select: { id: true, date: true } });
    const ownDates = new Set(own.map((n) => toISODate(n.date)));
    const stale = own.filter((n) => !wanted.has(toISODate(n.date)));
    if (stale.length > 0) await tx.inventoryNight.deleteMany({ where: { id: { in: stale.map((n) => n.id) } } });

    const toAdd = [...wanted.entries()].filter(([iso]) => !ownDates.has(iso)).map(([, date]) => date);
    let added = 0;
    let conflicts = 0;
    let hardConflicts = 0;
    if (toAdd.length > 0) {
      const held = await tx.inventoryNight.findMany({
        where: { unitId: feed.unitId, date: { in: toAdd } },
        select: { date: true, reservation: { select: { source: true } } },
      });
      const heldBy = new Map(held.map((h) => [toISODate(h.date), h.reservation?.source ?? null]));
      const free: Date[] = [];
      for (const date of toAdd) {
        const iso = toISODate(date);
        if (!heldBy.has(iso)) {
          free.push(date);
          continue;
        }
        const holderSource = heldBy.get(iso);
        // The OTA's own booking, already imported from its email, is exactly what the feed says: not a conflict.
        if (holderSource === feed.source) continue;
        conflicts++;
        if (holderSource) hardConflicts++;
      }
      if (free.length > 0) {
        const res = await tx.inventoryNight.createMany({
          data: free.map((date) => ({
            organizationId,
            unitId: feed.unitId,
            date,
            feedId,
            blockReason: `Booked on ${label} (calendar sync)`,
          })),
          skipDuplicates: true,
        });
        added = res.count;
        conflicts += free.length - res.count;
      }
    }
    await tx.calendarFeed.update({
      where: { id: feedId },
      data: {
        status: "OK",
        lastError: null,
        consecutiveFailures: 0,
        lastSyncedAt: now,
        nextRunAt: new Date(now.getTime() + OK_INTERVAL_MS),
        leaseUntil: null,
        lastEventCount: events.length,
        conflictCount: conflicts,
      },
    });
    return { added, removed: stale.length, conflicts, hardConflicts };
  });

  if (outcome.hardConflicts > 0 && feed.conflictCount === 0) {
    await alertOwners(
      organizationId,
      `Possible double booking: ${label} (${feed.unit.name})`,
      `The ${label} calendar shows dates for ${feed.unit.name} that are already booked here by another reservation. Nothing was overwritten. Please check the bookings for those dates.`,
      deps.sender,
      { severity: "CRITICAL", path: "/admin/calendar" },
    );
  }
  return { ok: true, added: outcome.added, removed: outcome.removed, conflicts: outcome.conflicts, events: events.length };
}
