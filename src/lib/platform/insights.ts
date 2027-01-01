/** Everything the panel works out from a snapshot. Pure, so sample data and real data behave the same. */
import { TIERS } from "@/lib/billing/plans";
import type { Activity, Business, PlatformInvoice, SetupStep, Snapshot } from "./types";

const DAY = 86_400_000;
const IST_OFFSET_MS = 5.5 * 3_600_000;
export const ENDING_SOON_DAYS = 14;
export const FREE_ENDING_SOON_DAYS = 7;
export const GRACE_DAYS = 7;
export const STUCK_AFTER_DAYS = 3;

export const SETUP_STEPS: { id: SetupStep; label: string }[] = [
  { id: "home", label: "Added a home" },
  { id: "photo", label: "Added a photo" },
  { id: "price", label: "Set a price" },
  { id: "live", label: "Home is live" },
  { id: "inbox", label: "Connected booking inbox" },
  { id: "calendar", label: "Added a calendar link" },
];

/** Direct has no booking inbox, so connecting one is not a step for them. */
export const setupSteps = (b: Pick<Business, "tier">) => SETUP_STEPS.filter((s) => s.id !== "inbox" || b.tier === "PRO");
export const setupDone = (b: Business) => setupSteps(b).filter((s) => b.setup[s.id]).length;
export const isPaying = (b: Business) => b.plan === "PAYING" || b.plan === "GRACE";
export const onFreeMonth = (b: Business) => b.plan === "FREE_MONTH" || b.plan === "FREE_ENDED";
export const pricePerHomePaise = (b: Pick<Business, "tier">) => TIERS[b.tier].pricePaise;
export const daysUntil = (iso: string, now: Date) => Math.ceil((new Date(iso).getTime() - now.getTime()) / DAY);

/** "YYYY-MM" in India time. */
export const istMonth = (iso: string | Date) => new Date(new Date(iso).getTime() + IST_OFFSET_MS).toISOString().slice(0, 7);
export const istDay = (iso: string | Date) => new Date(new Date(iso).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

export const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
export const rupeesExact = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
export const monthName = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export type Todo = {
  key: string;
  kind: "request" | "grace" | "ending" | "connection" | "referral" | "stuck";
  tone: "critical" | "warning" | "default";
  title: string;
  detail: string;
  businessId: string;
  action: "payment" | "open";
};

/** Who to chase, most urgent first. Suspended businesses are left alone. */
export function needsYou(s: Snapshot, now: Date = new Date(s.takenAt)): Todo[] {
  const paidOnce = new Set(s.invoices.map((i) => i.businessId));
  const todos: Todo[] = [];
  const add = (b: Business, t: Omit<Todo, "key" | "businessId">) => todos.push({ ...t, key: `${t.kind}:${b.id}`, businessId: b.id });
  for (const b of s.businesses) {
    if (b.suspended) continue;
    if (b.request) add(b, { kind: "request", tone: "critical", title: `${b.name} asked to pay`, detail: b.request.note || `Asked on ${day(b.request.at)}`, action: "payment" });
    if (b.plan === "GRACE" && b.paidUntil) {
      const left = Math.max(0, GRACE_DAYS + daysUntil(b.paidUntil, now));
      add(b, { kind: "grace", tone: "critical", title: `${b.name}: paid time has ended`, detail: `Ended ${day(b.paidUntil)}. Homes are hidden in ${plural(left, "day")}.`, action: "payment" });
    }
    if (b.plan === "FREE_ENDED" && b.paidUntil) {
      const left = Math.max(0, GRACE_DAYS + daysUntil(b.paidUntil, now));
      add(b, { kind: "grace", tone: "critical", title: `${b.name}: free month has ended`, detail: `Ended ${day(b.paidUntil)}. Homes are hidden in ${plural(left, "day")}.`, action: "payment" });
    }
    if (b.plan === "FREE_MONTH" && b.paidUntil && daysUntil(b.paidUntil, now) <= FREE_ENDING_SOON_DAYS && !b.request) {
      add(b, { kind: "ending", tone: "warning", title: `${b.name}: free month ends soon`, detail: `Free until ${day(b.paidUntil)}, ${plural(b.live, "live home")}`, action: "payment" });
    }
    if (b.plan === "PAYING" && b.paidUntil && daysUntil(b.paidUntil, now) <= ENDING_SOON_DAYS && !b.request) {
      add(b, { kind: "ending", tone: "warning", title: `${b.name} renews soon`, detail: `Paid until ${day(b.paidUntil)}, ${plural(b.live, "live home")}`, action: "payment" });
    }
    const inboxFailing = b.inbox === "error" && b.tier === "PRO";
    if (inboxFailing || b.calendarsFailing > 0) {
      const what = [inboxFailing ? "booking inbox" : null, b.calendarsFailing > 0 ? plural(b.calendarsFailing, "calendar link") : null].filter(Boolean).join(" and ");
      add(b, { kind: "connection", tone: "warning", title: `${b.name} has stopped syncing`, detail: `Failing: ${what}`, action: "open" });
    }
    if (b.referredBy && !b.referralCredited && paidOnce.has(b.id)) {
      add(b, { kind: "referral", tone: "default", title: `${b.referredBy} has earned a free month`, detail: `${b.name}, who they referred, has paid`, action: "open" });
    }
    if (b.homes === 0 && now.getTime() - new Date(b.createdAt).getTime() > STUCK_AFTER_DAYS * DAY) {
      add(b, { kind: "stuck", tone: "default", title: `${b.name} has not added a home`, detail: `Signed up ${day(b.createdAt)}. Worth a call.`, action: "open" });
    }
  }
  const order: Todo["kind"][] = ["request", "grace", "ending", "connection", "referral", "stuck"];
  return todos.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}

export function totals(s: Snapshot, now: Date = new Date(s.takenAt)) {
  const month = istMonth(now);
  const thisMonth = s.invoices.filter((i) => istMonth(i.issuedAt) === month);
  const paying = s.businesses.filter((b) => isPaying(b) && !b.suspended);
  return {
    businesses: s.businesses.length,
    newThisMonth: s.businesses.filter((b) => istMonth(b.createdAt) === month).length,
    paying: paying.length,
    freeAccess: s.businesses.filter((b) => b.plan === "FREE_ACCESS").length,
    liveHomes: s.businesses.reduce((n, b) => n + (b.suspended ? 0 : b.live), 0),
    collectedPaise: thisMonth.reduce((n, i) => n + i.basePaise, 0),
    collectedGstPaise: thisMonth.reduce((n, i) => n + i.totalPaise - i.basePaise, 0),
    monthlyPaise: paying.reduce((n, b) => n + b.paidProperties * pricePerHomePaise(b), 0),
  };
}

/** Where hosts get stuck on the way to paying. */
export function funnel(s: Snapshot): { label: string; count: number }[] {
  const n = (f: (b: Business) => boolean) => s.businesses.filter(f).length;
  return [
    { label: "Signed up", count: s.businesses.length },
    { label: "Added a home", count: n((b) => b.setup.home) },
    { label: "Set a price", count: n((b) => b.setup.price) },
    { label: "Home is live", count: n((b) => b.setup.live) },
    { label: "Paying", count: n(isPaying) },
  ];
}

/** Money received before GST, for each of the last `months` months, oldest first. */
export function collectedByMonth(invoices: PlatformInvoice[], now: Date, months = 6): { month: string; paise: number }[] {
  const [y, m] = istMonth(now).split("-").map(Number);
  return Array.from({ length: months }, (_, i) => {
    const month = new Date(Date.UTC(y, m - months + i, 1)).toISOString().slice(0, 7);
    return { month, paise: invoices.filter((x) => istMonth(x.issuedAt) === month).reduce((n, x) => n + x.basePaise, 0) };
  });
}

export function gstTotals(invoices: PlatformInvoice[], financialYear: string) {
  const rows = invoices.filter((i) => i.financialYear === financialYear);
  const sum = (key: "basePaise" | "cgstPaise" | "sgstPaise" | "igstPaise" | "totalPaise") => rows.reduce((n, i) => n + i[key], 0);
  return { count: rows.length, basePaise: sum("basePaise"), cgstPaise: sum("cgstPaise"), sgstPaise: sum("sgstPaise"), igstPaise: sum("igstPaise"), totalPaise: sum("totalPaise") };
}

export function renewals(s: Snapshot, withinDays = 30, now: Date = new Date(s.takenAt)): Business[] {
  return s.businesses
    .filter((b) => !b.suspended && (isPaying(b) || onFreeMonth(b)) && b.paidUntil && daysUntil(b.paidUntil, now) <= withinDays)
    .sort((a, b) => a.paidUntil!.localeCompare(b.paidUntil!));
}

export const FILTERS = [
  { id: "all", label: "All" },
  { id: "needs", label: "Needs you" },
  { id: "paying", label: "Paying" },
  { id: "unpaid", label: "Not paying" },
  { id: "direct", label: "Direct" },
  { id: "pro", label: "Pro" },
  { id: "suspended", label: "Suspended" },
] as const;
export type FilterId = (typeof FILTERS)[number]["id"];

export function filterBusinesses(businesses: Business[], filter: FilterId, query: string, needing: ReadonlySet<string>): Business[] {
  const q = query.trim().toLowerCase();
  const match: Record<FilterId, (b: Business) => boolean> = {
    all: () => true,
    needs: (b) => needing.has(b.id),
    paying: isPaying,
    unpaid: (b) => !isPaying(b) && b.plan !== "FREE_ACCESS",
    direct: (b) => b.tier === "DIRECT",
    pro: (b) => b.tier === "PRO",
    suspended: (b) => b.suspended,
  };
  return businesses.filter((b) => match[filter](b) && (!q || [b.name, b.slug, b.ownerName, b.ownerEmail, b.phone].some((v) => v.toLowerCase().includes(q))));
}

export function describeActivity(a: Activity): string {
  const d = a.detail;
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  switch (a.action) {
    case "free_month.started":
      return `First home went live, free until ${day(text(d.until))}`;
    case "payment.recorded":
      return `Payment of ${rupees(Number(d.baseAmountPaise) || 0)} recorded, ${plural(Number(d.properties) || 0, "home")} for ${plural(Number(d.months) || 0, "month")}`;
    case "plan.set":
      return d.plan === "FREE" ? "Paid time ended" : "Free access given";
    case "tier.set":
      return `Moved to ${d.tier === "DIRECT" ? "Direct" : "Pro"}`;
    case "gst.set":
      return d.on ? "GST add-on switched on" : "GST add-on switched off";
    case "status.set":
      return d.to === "SUSPENDED" ? `Suspended${text(d.reason) ? `: ${text(d.reason)}` : ""}` : "Reinstated";
    case "referral.granted":
      return "Given a free month for a referral";
    case "upgrade.requested":
      return `Asked to pay${text(d.note) ? `: ${text(d.note)}` : ""}`;
    default:
      return a.action;
  }
}

/** One CSV cell. A leading =, +, - or @ is neutralised so a spreadsheet never runs a business name as a formula. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function invoicesCsv(invoices: PlatformInvoice[]): string {
  const money = (p: number) => (p / 100).toFixed(2);
  const head = ["Invoice", "Date", "Business", "Buyer GSTIN", "Buyer state", "Reference", "Before GST", "CGST", "SGST", "IGST", "Total"];
  const rows = invoices.map((i) => [i.number, istDay(i.issuedAt), i.businessName, i.buyerGstin, i.buyerState, i.reference, money(i.basePaise), money(i.cgstPaise), money(i.sgstPaise), money(i.igstPaise), money(i.totalPaise)]);
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
