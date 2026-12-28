import type { Cell } from "@/lib/dashboard/calendar-grid";
import type { TimelineRow } from "@/components/stay-timeline";
import { addDays, parseISODate, toISODate } from "@/lib/dates";

/* Sample homes for the product demos. Nothing here is a real property, guest or booking. */

export const SAMPLE_HOMES = [
  { id: "palm", name: "Palm Court", sub: "Goa", price: 6500 },
  { id: "deodar", name: "Deodar Cottage", sub: "Manali", price: 4200 },
  { id: "lake", name: "Lake Room", sub: "Udaipur", price: 3800 },
  { id: "garden", name: "Garden Room", sub: "Goa", price: 3200 },
] as const;

export const sampleDays = (count: number, from = "2027-01-08") => Array.from({ length: count }, (_, i) => toISODate(addDays(parseISODate(from), i)));

export type SampleStay = { id: string; home: string; from: number; nights: number; source: "DIRECT" | "AIRBNB" | "BOOKING_COM" | "AGODA" | "BLOCK"; guest: string };

export function sampleRows(days: string[], stays: SampleStay[]): TimelineRow[] {
  return SAMPLE_HOMES.map((home) => ({
    id: home.id,
    name: home.name,
    sub: home.sub,
    cells: days.map((date, i): Cell => {
      const stay = stays.find((s) => s.home === home.id && i >= s.from && i < s.from + s.nights);
      if (!stay) return { date, state: "FREE", price: home.price };
      if (stay.source === "BLOCK") return { date, state: "BLOCKED", label: stay.guest };
      return { date, state: "BOOKED", source: stay.source, reservationId: stay.id, label: stay.guest };
    }),
  }));
}

export const STANDING_STAYS: SampleStay[] = [
  { id: "s1", home: "palm", from: 8, nights: 3, source: "DIRECT", guest: "Farah" },
  { id: "s2", home: "deodar", from: 6, nights: 2, source: "BLOCK", guest: "Repairs" },
  { id: "s3", home: "lake", from: 0, nights: 2, source: "DIRECT", guest: "Vikram" },
  { id: "s4", home: "garden", from: 3, nights: 3, source: "DIRECT", guest: "Neil" },
];
