/** Made-up businesses for looking around. Held in memory only: nothing here is ever written to the database. */
import { FOUNDING_PRICE_PAISE, PRO_PRICE_PAISE } from "@/lib/billing/plans";
import type { Activity, Business, PlatformInvoice, Snapshot, SystemCheck } from "./types";

const DAY = 86_400_000;

type Spec = {
  name: string;
  owner: string;
  age: number;
  homes: number;
  live: number;
  plan: Business["plan"];
  /** Days from today to the end of paid time. */
  until?: number;
  founding?: boolean;
  payments?: number[];
  extra?: Partial<Business>;
  asked?: string;
};

const SPECS: Spec[] = [
  { name: "Cedar Nest Stays", owner: "Asha", age: 2, homes: 2, live: 0, plan: "NOT_PAYING", asked: "Two cottages in Manali, ready to go live." },
  { name: "Blue Door Homes", owner: "Vikram", age: 6, homes: 0, live: 0, plan: "NOT_PAYING" },
  { name: "Palm Court Villas", owner: "Neha", age: 40, homes: 3, live: 3, plan: "PAYING", until: 9, founding: true, payments: [32] },
  { name: "Hillside Rooms", owner: "Rahul", age: 75, homes: 1, live: 1, plan: "GRACE", until: -3, payments: [65, 34] },
  { name: "River Bend Cottages", owner: "Priya", age: 90, homes: 4, live: 4, plan: "PAYING", until: 75, founding: true, payments: [88], extra: { inbox: "error" } },
  { name: "Old Town Lofts", owner: "Arjun", age: 120, homes: 5, live: 4, plan: "PAYING", until: 150, payments: [118, 58, 0], extra: { calendarsFailing: 1 } },
  { name: "Lakeside Homestay", owner: "Meera", age: 25, homes: 2, live: 2, plan: "PAYING", until: 6, payments: [24], extra: { referredBy: "Palm Court Villas" } },
  { name: "Orchard House", owner: "Kabir", age: 15, homes: 1, live: 0, plan: "NOT_PAYING" },
  { name: "Sunrise Terrace", owner: "Ira", age: 55, homes: 2, live: 2, plan: "PAYING", until: 35, payments: [54, 23, 0] },
  { name: "Quiet Pines", owner: "Dev", age: 160, homes: 2, live: 0, plan: "LAPSED", until: -40, payments: [130] },
  { name: "Courtyard 9", owner: "Sana", age: 4, homes: 1, live: 0, plan: "NOT_PAYING" },
  { name: "Marigold Farm Stay", owner: "Tara", age: 100, homes: 1, live: 1, plan: "FREE_ACCESS", founding: true },
];

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export function sampleSnapshot(now: Date = new Date()): Snapshot {
  const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString();
  const invoices: PlatformInvoice[] = [];
  const activity: Activity[] = [];

  const businesses: Business[] = SPECS.map((s, i) => {
    const id = `sample-${i + 1}`;
    const founding = s.founding ?? false;
    const price = founding ? FOUNDING_PRICE_PAISE : PRO_PRICE_PAISE;
    for (const daysAgo of s.payments ?? []) {
      const base = price * Math.max(1, s.live);
      const gst = Math.round(base * 0.18);
      const at = new Date(now.getTime() - daysAgo * DAY);
      const year = at.getUTCMonth() >= 3 ? at.getUTCFullYear() : at.getUTCFullYear() - 1;
      const n = invoices.length + 1;
      invoices.push({
        id: `sample-invoice-${n}`, number: `SAMPLE/${String(n).padStart(4, "0")}`, businessId: id, businessName: s.name, buyerGstin: "", buyerState: "",
        issuedAt: at.toISOString(), financialYear: `${year}-${String((year + 1) % 100).padStart(2, "0")}`, reference: `SAMPLE-UPI-${1000 + n}`,
        basePaise: base, cgstPaise: 0, sgstPaise: 0, igstPaise: gst, totalPaise: base + gst,
      });
      activity.push({ id: `sample-log-pay-${n}`, at: at.toISOString(), businessId: id, businessName: s.name, actor: "you@example.com", action: "payment.recorded", detail: { baseAmountPaise: base, properties: Math.max(1, s.live), months: 1 } });
    }
    if (s.asked) activity.push({ id: `sample-log-ask-${i}`, at: ago(1), businessId: id, businessName: s.name, actor: "The host", action: "upgrade.requested", detail: { note: s.asked } });
    const calendars = s.live;
    const inbox = s.live > 0 ? "ok" : "none";
    return {
      id,
      slug: slug(s.name),
      name: s.name,
      suspended: false,
      createdAt: ago(s.age),
      ownerName: s.owner,
      ownerEmail: `${s.owner.toLowerCase()}@example.com`,
      phone: `+91 00000 ${String(10000 + i)}`,
      founding,
      gstAddon: i % 3 === 0,
      plan: s.plan,
      paidUntil: s.until === undefined ? null : new Date(now.getTime() + s.until * DAY).toISOString(),
      paidProperties: s.plan === "NOT_PAYING" || s.plan === "LAPSED" ? 0 : Math.max(1, s.live),
      homes: s.homes,
      live: s.live,
      members: s.homes > 2 ? 3 : 1,
      emailsThisMonth: s.live * 14,
      inbox,
      calendars,
      calendarsFailing: 0,
      emailsToCheck: s.live > 2 ? 2 : 0,
      referredBy: null,
      referralCredited: false,
      request: s.asked ? { at: ago(1), note: s.asked } : null,
      setup: { home: s.homes > 0, photo: s.homes > 0 && i !== 7, price: s.homes > 0 && i !== 10, live: s.live > 0, inbox: inbox === "ok", calendar: calendars > 0 },
      ...s.extra,
    } satisfies Business;
  });

  const checks: SystemCheck[] = [
    { id: "email", label: "Sign-in and alert emails", ok: true, without: "Nobody can get a sign-in code.", settings: "SMTP_HOST, SMTP_USER, SMTP_PASSWORD" },
    { id: "ai", label: "Reading booking emails", ok: false, without: "Booking emails are not turned into bookings.", settings: "Anthropic key, under Keys" },
    { id: "storage", label: "Guest ID photos", ok: false, without: "Guests type their ID but cannot attach a photo.", settings: "Storage keys, under Keys" },
    { id: "gst", label: "Your GST details on invoices", ok: false, without: "Invoices can go out without your GSTIN or address.", settings: "SUPPLIER_GSTIN, SUPPLIER_STATE, SUPPLIER_ADDRESS" },
  ];

  invoices.sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  activity.sort((a, b) => b.at.localeCompare(a.at));
  businesses.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { sample: true, takenAt: now.toISOString(), businesses, invoices, activity, checks, admins: ["you@example.com"], foundingTaken: businesses.filter((b) => b.founding).length };
}
