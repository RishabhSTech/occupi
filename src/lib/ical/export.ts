import "server-only";
import { randomBytes } from "node:crypto";
import type { BookingSource } from "@prisma/client";
import { assertCan, NotFoundError, type Actor } from "@/lib/auth/permissions";
import { addDays, toISODate, toUTCDate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import { buildIcs, type IcsEvent } from "@/lib/ical/ics";

export async function createOrRotateExportToken(actor: Actor, unitId: string, source: BookingSource): Promise<{ token: string; path: string }> {
  assertCan(actor, "property:write");
  const token = randomBytes(32).toString("base64url");
  await withTenant(actor, async (tx) => {
    const unit = await tx.unit.findUnique({ where: { id: unitId }, select: { id: true, property: { select: { isSample: true } } } });
    if (!unit) throw new NotFoundError("Unit");
    if (unit.property.isSample) throw new Error("Sample data cannot be connected to a calendar.");
    await tx.exportToken.upsert({
      where: { organizationId_unitId_source: { organizationId: actor.organizationId, unitId, source } },
      create: { organizationId: actor.organizationId, unitId, source, token },
      update: { token, createdAt: new Date() },
    });
  });
  return { token, path: `/ical/${token}.ics` };
}

export async function revokeExportToken(actor: Actor, unitId: string, source: BookingSource): Promise<void> {
  assertCan(actor, "property:write");
  await withTenant(actor, (tx) => tx.exportToken.deleteMany({ where: { unitId, source } }));
}

/** The secret links of a property's units. Links are secrets, so reading them needs write rights. */
export async function getExportUrls(actor: Actor, propertyId: string) {
  assertCan(actor, "property:write");
  return withTenant(actor, async (tx) => {
    const rows = await tx.exportToken.findMany({
      where: { unit: { propertyId } },
      include: { unit: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((r) => ({ unitId: r.unitId, unitName: r.unit.name, source: r.source, path: `/ical/${r.token}.ics` }));
  });
}

/** Public lookup: finds the one token row the caller presents (no session exists here). */
export async function resolveExportToken(token: string): Promise<{ organizationId: string; unitId: string; source: BookingSource } | null> {
  if (!token || token.length > 200) return null;
  const row = await withTenant({}, async (tx) => {
    await tx.$executeRaw`select set_config('app.export_token', ${token}, true)`;
    return tx.exportToken.findFirst({ where: { token } });
  });
  return row ? { organizationId: row.organizationId, unitId: row.unitId, source: row.source } : null;
}

/** Occupied nights of one unit as an .ics for `source`: everything except what came from that OTA. Dates only. */
export async function buildExportFeed(organizationId: string, unitId: string, source: BookingSource, now: Date): Promise<string> {
  const from = addDays(toUTCDate(now), -1);
  const rows = await withTenant({ organizationId }, (tx) =>
    tx.inventoryNight.findMany({
      where: { unitId, date: { gte: from } },
      select: { date: true, feed: { select: { source: true } }, reservation: { select: { source: true } } },
      orderBy: { date: "asc" },
    }),
  );
  const dates = rows
    .filter((r) => r.feed?.source !== source && r.reservation?.source !== source)
    .map((r) => toISODate(r.date));
  const events: IcsEvent[] = [];
  for (const iso of dates) {
    const next = toISODate(addDays(new Date(iso), 1));
    const last = events.at(-1);
    if (last && last.end === iso) last.end = next;
    else events.push({ uid: `occupi-${unitId}-${iso}`, start: iso, end: next });
  }
  return buildIcs(events, { prodId: "-//Occupi//Calendar//EN", now });
}
