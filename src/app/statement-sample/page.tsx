// Sample screen with made-up figures, to look at before the statement goes live. Never merge this.
import type { Metadata } from "next";
import { StatementSheet } from "@/bo/components/admin/statement-sheet";
import { buildStatement, type StatementEntry } from "@/lib/statement/build";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const stay = (propertyId: string, date: string, code: string, guest: string, nights: number, source: "AIRBNB" | "DIRECT" | "BOOKING_COM", total: number, fee: number): StatementEntry[] => {
  const booking = { code, guest, nights, source };
  const row = { propertyId, date, description: code, unpaid: false, booking };
  return [
    { ...row, type: "REVENUE", amount: total, category: "Accommodation" },
    ...(fee ? [{ ...row, type: "OTA_FEE" as const, amount: fee, category: "Channel Commission" }] : []),
  ];
};
const bill = (propertyId: string, date: string, category: string, amount: number, description: string, unpaid = false): StatementEntry => ({
  propertyId, date, type: "EXPENSE", amount, category, description, unpaid, booking: null,
});

const checkout = (date: string, nights: number) => new Date(Date.parse(date) + nights * 86_400_000).toISOString().slice(0, 10);

const entries: StatementEntry[] = [
  ...stay("a", "2026-12-02", "SAMPLE-101", "Sample Guest One", 3, "AIRBNB", 13500, 405),
  bill("a", "2026-12-05", "Cleaning", 700, "Turnover clean"),
  ...stay("b", "2026-12-06", "SAMPLE-102", "Sample Guest Two", 2, "DIRECT", 7200, 0),
  bill("b", "2026-12-08", "Electricity", 2140, "November bill"),
  ...stay("a", "2026-12-12", "SAMPLE-103", "Sample Guest Three", 4, "BOOKING_COM", 19200, 2880),
  bill("a", "2026-12-15", "Internet", 999, "Monthly plan"),
  ...stay("b", "2026-12-19", "SAMPLE-104", "Sample Guest Four", 3, "AIRBNB", 11400, 342),
  ...stay("a", "2026-12-24", "SAMPLE-105", "Sample Guest Five", 5, "DIRECT", 31000, 0),
  bill("b", "2026-12-28", "Staff", 8000, "Caretaker salary", true),
];

export default function StatementSamplePage() {
  const statement = buildStatement({
    month: "2026-12",
    today: "2027-01-02",
    showGuests: true,
    homes: [
      { id: "a", name: "Sample Villa", units: 1, sharePercent: null, sample: false },
      { id: "b", name: "Sample Studio", units: 1, sharePercent: null, sample: false },
    ],
    entries,
    stays: entries
      .filter((e) => e.type === "REVENUE")
      .map((e) => ({ propertyId: e.propertyId, checkIn: e.date, checkOut: checkout(e.date, e.booking!.nights) })),
  });
  return (
    <main className="admin-app min-h-svh px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-4">
        <p className="text-sm text-muted-foreground">Sample with made-up homes, guests and amounts.</p>
        <StatementSheet statement={{ ...statement, business: "Sample Homestays", owner: null, today: "2027-01-02", hasSample: false }} running={false} />
      </div>
    </main>
  );
}
