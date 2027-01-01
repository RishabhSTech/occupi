import "server-only";
import { entitlementsFrom, freeMonthState, type SubscriptionRow } from "@/lib/billing/entitlements";
import { adminDb } from "@/lib/db/client";
import { periodOf } from "@/lib/mailbox/limits";
import { assertPlatformAdmin } from "./guard";
import { readSettings } from "./settings";
import type { Business, PlanState, Snapshot, SystemCheck } from "./types";

/** The only audit entries the panel reads. Host entries can name guests, so they are never loaded. */
export const PLATFORM_ACTIONS = ["upgrade.requested", "free_month.started", "payment.recorded", "plan.set", "founding.set", "gst.set", "status.set", "referral.granted"];

export function planState(sub: SubscriptionRow | null, now: Date): PlanState {
  const e = entitlementsFrom(sub, now);
  const free = freeMonthState(sub, now);
  if (e.plan === "PRO" && free) return free === "running" ? "FREE_MONTH" : "FREE_ENDED";
  if (e.plan === "PRO") return !e.periodEnd ? "FREE_ACCESS" : e.periodEnd.getTime() < now.getTime() ? "GRACE" : "PAYING";
  return sub?.plan === "PRO" && sub.currentPeriodEnd ? "LAPSED" : "NOT_PAYING";
}

/** Which platform settings are filled in. Only yes or no ever leaves the server, never a value. */
export function systemChecks(env: Record<string, string | undefined> = process.env): SystemCheck[] {
  const has = (...names: string[]) => names.every((n) => !!env[n]?.trim());
  return [
    { id: "email", label: "Sign-in and alert emails", ok: has("SMTP_HOST"), without: "Nobody can get a sign-in code.", settings: "SMTP_HOST, SMTP_USER, SMTP_PASSWORD" },
    { id: "ai", label: "Reading booking emails", ok: has("ANTHROPIC_API_KEY"), without: "Booking emails are not turned into bookings.", settings: "Anthropic key, under Keys" },
    { id: "storage", label: "Guest ID photos", ok: has("S3_ENDPOINT", "S3_ACCESS_KEY", "S3_SECRET_KEY"), without: "Guests type their ID but cannot attach a photo.", settings: "Storage keys, under Keys" },
    { id: "cron", label: "Daily sync of inboxes and calendars", ok: has("CRON_SECRET"), without: "Nothing syncs on its own.", settings: "CRON_SECRET" },
    { id: "gst", label: "Your GST details on invoices", ok: has("SUPPLIER_GSTIN", "SUPPLIER_STATE", "SUPPLIER_ADDRESS"), without: "Invoices can go out without your GSTIN or address, and with no state set every buyer is charged IGST.", settings: "SUPPLIER_GSTIN, SUPPLIER_STATE, SUPPLIER_ADDRESS" },
    { id: "support", label: "Support email on the website", ok: has("NEXT_PUBLIC_SUPPORT_EMAIL"), without: "Hosts have no address to write to.", settings: "NEXT_PUBLIC_SUPPORT_EMAIL" },
  ];
}

const adminList = () => (process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

const grouped = <T,>(rows: T[], key: (row: T) => string) => {
  const map = new Map<string, T[]>();
  for (const row of rows) map.set(key(row), [...(map.get(key(row)) ?? []), row]);
  return map;
};

/** The environment, with keys saved in the panel counted as set. */
async function settingsAsEnv(): Promise<Record<string, string | undefined>> {
  const saved = await readSettings();
  return { ...process.env, ANTHROPIC_API_KEY: saved.anthropic_api_key, S3_ENDPOINT: saved.storage_endpoint, S3_ACCESS_KEY: saved.storage_access_key, S3_SECRET_KEY: saved.storage_secret_key };
}

/** One read of everything the panel shows, in a fixed number of queries however many businesses there are. */
export async function getSnapshot(adminEmail: string, now = new Date()): Promise<Snapshot> {
  assertPlatformAdmin(adminEmail);
  const orgs = await adminDb.organization.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
    select: { id: true, slug: true, name: true, status: true, createdAt: true, referredById: true, contactPhone: true, whatsapp: true },
  });
  const inOrgs = { organizationId: { in: orgs.map((o) => o.id) } };
  const [subs, members, homes, usage, inboxes, feeds, toCheck, credits, invoices, logs, foundingTaken] = await Promise.all([
    adminDb.subscription.findMany({ where: inOrgs }),
    adminDb.membership.findMany({ where: inOrgs, orderBy: { createdAt: "asc" }, select: { organizationId: true, role: true, user: { select: { name: true, email: true } } } }),
    adminDb.property.findMany({ where: { ...inOrgs, isSample: false, status: { not: "ARCHIVED" } }, select: { organizationId: true, status: true, basePrice: true, _count: { select: { photos: true } } } }),
    adminDb.aiUsage.findMany({ where: { ...inOrgs, period: periodOf(now) }, select: { organizationId: true, emailsParsed: true } }),
    adminDb.mailboxConnection.findMany({ where: inOrgs, select: { organizationId: true, status: true } }),
    adminDb.calendarFeed.findMany({ where: { ...inOrgs, unit: { property: { isSample: false } } }, select: { organizationId: true, status: true } }),
    adminDb.processedEmail.groupBy({ by: ["organizationId"], where: { ...inOrgs, status: { in: ["NEEDS_REVIEW", "FAILED"] } }, _count: { _all: true } }),
    adminDb.referralCredit.findMany({ select: { referredId: true } }),
    adminDb.invoice.findMany({ where: inOrgs, orderBy: { issuedAt: "desc" }, take: 2000 }),
    adminDb.auditLog.findMany({ where: { ...inOrgs, action: { in: PLATFORM_ACTIONS } }, orderBy: { createdAt: "desc" }, take: 500, select: { id: true, organizationId: true, actor: true, action: true, detail: true, createdAt: true } }),
    adminDb.subscription.count({ where: { founding: true } }),
  ]);

  const names = new Map(orgs.map((o) => [o.id, o.name]));
  const subOf = new Map(subs.map((s) => [s.organizationId, s]));
  const membersOf = grouped(members, (m) => m.organizationId);
  const homesOf = grouped(homes, (h) => h.organizationId);
  const feedsOf = grouped(feeds, (f) => f.organizationId);
  const logsOf = grouped(logs, (l) => l.organizationId);
  const usageOf = new Map(usage.map((u) => [u.organizationId, u.emailsParsed]));
  const inboxOf = new Map(inboxes.map((i) => [i.organizationId, i.status]));
  const toCheckOf = new Map(toCheck.map((t) => [t.organizationId, t._count._all]));
  const credited = new Set(credits.map((c) => c.referredId));
  const detailOf = (d: unknown) => (d && typeof d === "object" && !Array.isArray(d) ? (d as Record<string, unknown>) : {});

  const businesses: Business[] = orgs.map((o) => {
    const sub = subOf.get(o.id) ?? null;
    const people = membersOf.get(o.id) ?? [];
    const owner = (people.find((m) => m.role === "OWNER") ?? people[0])?.user;
    const own = homesOf.get(o.id) ?? [];
    const calendars = feedsOf.get(o.id) ?? [];
    const inbox = inboxOf.get(o.id);
    // A request is answered by any payment or grant made after it.
    const history = logsOf.get(o.id) ?? [];
    const asked = history.find((l) => l.action === "upgrade.requested");
    const answered = asked && history.some((l) => (l.action === "payment.recorded" || l.action === "plan.set" || (l.action === "gst.set" && String(detailOf(asked.detail).note ?? "").startsWith("GST add-on"))) && l.createdAt > asked.createdAt);
    const live = own.filter((h) => h.status === "ACTIVE").length;
    return {
      id: o.id,
      slug: o.slug,
      name: o.name,
      suspended: o.status !== "ACTIVE",
      createdAt: o.createdAt.toISOString(),
      ownerName: owner?.name ?? "",
      ownerEmail: owner?.email ?? "",
      phone: o.contactPhone || o.whatsapp,
      founding: sub?.founding ?? false,
      gstAddon: sub?.gstAddon ?? false,
      plan: planState(sub, now),
      paidUntil: sub?.currentPeriodEnd?.toISOString() ?? null,
      paidProperties: entitlementsFrom(sub, now).limits.properties,
      homes: own.length,
      live,
      members: people.length,
      emailsThisMonth: usageOf.get(o.id) ?? 0,
      inbox: !inbox || inbox === "DISCONNECTED" ? "none" : inbox === "ERROR" ? "error" : "ok",
      calendars: calendars.length,
      calendarsFailing: calendars.filter((f) => f.status === "ERROR").length,
      emailsToCheck: toCheckOf.get(o.id) ?? 0,
      referredBy: o.referredById ? (names.get(o.referredById) ?? null) : null,
      referralCredited: credited.has(o.id),
      request: asked && !answered ? { at: asked.createdAt.toISOString(), note: String(detailOf(asked.detail).note ?? "") } : null,
      setup: {
        home: own.length > 0,
        photo: own.some((h) => h._count.photos > 0),
        price: own.some((h) => Number(h.basePrice) > 0),
        live: live > 0,
        inbox: inbox === "CONNECTED",
        calendar: calendars.length > 0,
      },
    };
  });

  return {
    sample: false,
    takenAt: now.toISOString(),
    businesses,
    invoices: invoices.map((i) => ({
      id: i.id,
      number: i.number,
      businessId: i.organizationId,
      businessName: names.get(i.organizationId) ?? i.buyerName,
      buyerGstin: i.buyerGstin,
      buyerState: i.buyerState,
      issuedAt: i.issuedAt.toISOString(),
      financialYear: i.financialYear,
      reference: i.paymentReference,
      basePaise: i.baseAmountPaise,
      cgstPaise: i.cgstPaise,
      sgstPaise: i.sgstPaise,
      igstPaise: i.igstPaise,
      totalPaise: i.totalPaise,
    })),
    activity: logs.map((l) => ({
      id: l.id,
      at: l.createdAt.toISOString(),
      businessId: l.organizationId,
      businessName: names.get(l.organizationId) ?? "",
      // Host requests are logged by user id; only admins are logged by email.
      actor: l.actor.includes("@") ? l.actor : "The host",
      action: l.action,
      detail: detailOf(l.detail),
    })),
    checks: systemChecks(await settingsAsEnv()),
    admins: adminList(),
    foundingTaken,
  };
}
