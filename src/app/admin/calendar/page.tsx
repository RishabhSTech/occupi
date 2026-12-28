import Link from "next/link";
import { requireMembership } from "@/lib/auth/guards";
import { addDays, endOfMonthUTC, startOfMonthUTC, toISODate, todayUTC } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import { listProperties } from "@/lib/property/properties";
import { BlockForm } from "./block-form";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ property?: string; month?: string }> }) {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const properties = await listProperties(actor);
  const params = await searchParams;
  const property = properties.find((p) => p.id === params.property) ?? properties[0];
  if (!property) return <main className="p-6">Add a property first.</main>;

  const monthStart = startOfMonthUTC(/^\d{4}-\d{2}$/.test(params.month ?? "") ? new Date(`${params.month}-01T00:00:00Z`) : todayUTC());
  const monthEnd = endOfMonthUTC(monthStart);
  const nights = await withTenant(actor, (tx) =>
    tx.inventoryNight.findMany({
      where: { unit: { propertyId: property.id }, date: { gte: monthStart, lte: monthEnd } },
      include: { reservation: { select: { code: true } } },
      orderBy: { date: "asc" },
    }),
  );
  const byDate = new Map<string, string[]>();
  for (const n of nights) {
    const label = n.reservation ? `booked ${n.reservation.code}` : `blocked${n.blockReason ? ` (${n.blockReason})` : ""}`;
    byDate.set(toISODate(n.date), [...(byDate.get(toISODate(n.date)) ?? []), label]);
  }
  const days: string[] = [];
  for (let d = monthStart; d <= monthEnd; d = addDays(d, 1)) days.push(toISODate(d));
  const monthKey = toISODate(monthStart).slice(0, 7);
  const prev = toISODate(addDays(monthStart, -1)).slice(0, 7);
  const next = toISODate(addDays(monthEnd, 1)).slice(0, 7);

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-semibold">{property.name}</h1>
      <p className="mt-2 flex gap-4">
        <Link className="underline" href={`/admin/calendar?property=${property.id}&month=${prev}`}>Previous</Link>
        <strong>{monthKey}</strong>
        <Link className="underline" href={`/admin/calendar?property=${property.id}&month=${next}`}>Next</Link>
      </p>
      <ul className="mt-4 divide-y rounded border">
        {days.map((day) => (
          <li key={day} className="flex justify-between p-2">
            <span>{day}</span>
            <span>{byDate.get(day)?.join(", ") ?? "free"}</span>
          </li>
        ))}
      </ul>
      <BlockForm propertyId={property.id} />
    </main>
  );
}
