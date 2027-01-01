/**
 * The monthly statement: every rupee in and out of a month, line by line with a running balance,
 * the way a bank shows it. Pure: figures come in, the statement comes out. Sums are kept in paise.
 * It counts money the same way the Finance screens do: a stay counts on its check-in day, and
 * refundable deposits are left out.
 */
import type { BookingSource, TransactionType } from "@prisma/client";
import { SOURCE_LABELS } from "@/bo/lib/admin/sources";

export type StatementEntry = {
  propertyId: string;
  /** YYYY-MM-DD */
  date: string;
  type: TransactionType;
  amount: number;
  category: string;
  description: string | null;
  /** A bill that has fallen due and is not marked paid. */
  unpaid: boolean;
  booking: { code: string; guest: string; nights: number; source: BookingSource } | null;
};

export type StatementHome = { id: string; name: string; units: number; sharePercent: number | null; sample: boolean };
export type StatementStay = { propertyId: string; checkIn: string; checkOut: string };

export type StatementLine = {
  date: string;
  title: string;
  detail: string;
  home: string;
  /** All three in paise. */
  moneyIn: number;
  moneyOut: number;
  balance: number;
  unpaid: boolean;
};

export type HomeSummary = {
  id: string;
  name: string;
  stays: number;
  nights: number;
  occupancy: number;
  moneyIn: number;
  moneyOut: number;
  net: number;
  sharePercent: number | null;
  share: number | null;
};

export type Statement = {
  month: string;
  lines: StatementLine[];
  homes: HomeSummary[];
  sources: { source: string; stays: number; amount: number }[];
  moneyIn: number;
  moneyOut: number;
  net: number;
  stays: number;
  nights: number;
  occupancy: number;
  /** Null when no home has a share set. */
  share: number | null;
  /** Booked for later in this month: counted above, but the guest has not arrived yet. */
  upcoming: number;
};

const IN: TransactionType[] = ["REVENUE"];
const OUT: TransactionType[] = ["OTA_FEE", "PAYMENT_FEE", "EXPENSE", "INVESTMENT"];
const DAY = 86_400_000;

export function isMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function monthRange(month: string): { from: Date; to: Date; days: number } {
  const [year, m] = month.split("-").map(Number);
  const from = new Date(Date.UTC(year, m - 1, 1));
  const to = new Date(Date.UTC(year, m, 0));
  return { from, to, days: to.getUTCDate() };
}

export function shiftMonth(month: string, by: number): string {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7);
}

export function monthName(month: string): string {
  return monthRange(month).from.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** Today's date, YYYY-MM-DD, where the business is. */
export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function rupees(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 ? 2 : 0,
    maximumFractionDigits: paise % 100 ? 2 : 0,
  }).format(paise / 100);
}

const paise = (amount: number) => Math.round(amount * 100);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function words(entry: StatementEntry, showGuests: boolean): { title: string; detail: string } {
  const { booking, category, type } = entry;
  if (booking) {
    const title =
      type === "OTA_FEE" ? "Channel commission"
      : type === "PAYMENT_FEE" ? "Gateway fee"
      : category === "Accommodation" ? (showGuests ? `Stay: ${booking.guest}` : "Stay")
      : category;
    const detail =
      type === "REVENUE"
        ? `${booking.code} · ${plural(booking.nights, "night")} · ${SOURCE_LABELS[booking.source]}`
        : `${booking.code} · ${SOURCE_LABELS[booking.source]}`;
    return { title, detail };
  }
  // A typed note on money coming in can name a guest, so an owner's copy leaves it out.
  const note = type === "REVENUE" && !showGuests ? "" : (entry.description ?? "");
  return { title: category, detail: [note, entry.unpaid ? "not paid yet" : ""].filter(Boolean).join(" · ") };
}

export function buildStatement(input: {
  month: string;
  homes: StatementHome[];
  entries: StatementEntry[];
  stays: StatementStay[];
  /** YYYY-MM-DD */
  today: string;
  showGuests: boolean;
}): Statement {
  const { month, homes, today, showGuests } = input;
  const { from, to, days } = monthRange(month);
  const first = from.toISOString().slice(0, 10);
  const last = to.toISOString().slice(0, 10);
  const names = new Map(homes.map((h) => [h.id, h.name]));

  const entries = input.entries
    .filter((e) => names.has(e.propertyId) && e.date >= first && e.date <= last && (IN.includes(e.type) || OUT.includes(e.type)))
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date)
        || (a.booking?.code ?? "~").localeCompare(b.booking?.code ?? "~")
        || Number(OUT.includes(a.type)) - Number(OUT.includes(b.type))
        || a.category.localeCompare(b.category),
    );

  let balance = 0;
  const lines = entries.map((e): StatementLine => {
    const moneyIn = IN.includes(e.type) ? paise(e.amount) : 0;
    const moneyOut = OUT.includes(e.type) ? paise(e.amount) : 0;
    balance += moneyIn - moneyOut;
    return { date: e.date, ...words(e, showGuests), home: names.get(e.propertyId)!, moneyIn, moneyOut, balance, unpaid: e.unpaid };
  });

  const inMonth = (s: StatementStay) =>
    Math.max(0, Math.round((Math.min(Date.parse(s.checkOut), to.getTime() + DAY) - Math.max(Date.parse(s.checkIn), from.getTime())) / DAY));

  const summaries = homes.map((home): HomeSummary => {
    const mine = entries.filter((e) => e.propertyId === home.id);
    const stays = input.stays.filter((s) => s.propertyId === home.id);
    const moneyIn = mine.reduce((sum, e) => sum + (IN.includes(e.type) ? paise(e.amount) : 0), 0);
    const moneyOut = mine.reduce((sum, e) => sum + (OUT.includes(e.type) ? paise(e.amount) : 0), 0);
    const nights = stays.reduce((sum, s) => sum + inMonth(s), 0);
    const net = moneyIn - moneyOut;
    return {
      id: home.id,
      name: home.name,
      stays: stays.filter((s) => s.checkIn >= first && s.checkIn <= last).length,
      nights,
      occupancy: home.units ? Math.min(100, Math.round((nights * 100) / (days * home.units))) : 0,
      moneyIn,
      moneyOut,
      net,
      sharePercent: home.sharePercent,
      share: home.sharePercent === null ? null : Math.round((net * home.sharePercent) / 100),
    };
  });

  const sources = new Map<string, { stays: number; amount: number }>();
  for (const e of entries) {
    if (!e.booking || e.type !== "REVENUE" || e.category !== "Accommodation") continue;
    const label = SOURCE_LABELS[e.booking.source];
    const row = sources.get(label) ?? { stays: 0, amount: 0 };
    sources.set(label, { stays: row.stays + 1, amount: row.amount + paise(e.amount) });
  }

  const total = (pick: (h: HomeSummary) => number) => summaries.reduce((sum, h) => sum + pick(h), 0);
  const units = homes.reduce((sum, h) => sum + h.units, 0);
  const shared = summaries.filter((h) => h.share !== null);

  return {
    month,
    lines,
    homes: summaries,
    sources: [...sources.entries()].map(([source, row]) => ({ source, ...row })).sort((a, b) => b.amount - a.amount),
    moneyIn: total((h) => h.moneyIn),
    moneyOut: total((h) => h.moneyOut),
    net: total((h) => h.net),
    stays: total((h) => h.stays),
    nights: total((h) => h.nights),
    occupancy: units ? Math.min(100, Math.round((total((h) => h.nights) * 100) / (days * units))) : 0,
    share: shared.length ? shared.reduce((sum, h) => sum + h.share!, 0) : null,
    upcoming: entries.filter((e) => IN.includes(e.type) && e.date > today).reduce((sum, e) => sum + paise(e.amount), 0),
  };
}
