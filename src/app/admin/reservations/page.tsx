import { Plus, Search } from "lucide-react";
import Link from "next/link";
import type { ReservationStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SourceTag } from "@/components/admin/today-list";
import { requireMembership } from "@/lib/auth/guards";
import { assertCan, can } from "@/lib/auth/permissions";
import { toISODate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import { formatDateShort, formatINR } from "@/lib/format";

const STATUSES: ReservationStatus[] = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"];
const TONE = { PENDING: "warning", CONFIRMED: "success", COMPLETED: "neutral", CANCELLED: "danger", NO_SHOW: "danger" } as const;
const label = (s: string) => s.replace("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

export default async function ReservationsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  assertCan(actor, "reservation:read");
  const { status, q } = await searchParams;
  const filter = STATUSES.find((s) => s === status);
  const query = typeof q === "string" ? q.trim().slice(0, 80) : "";
  const rows = await withTenant(actor, (tx) =>
    tx.reservation.findMany({
      where: {
        ...(filter ? { status: filter } : {}),
        ...(query ? { OR: [{ code: { contains: query, mode: "insensitive" as const } }, { guest: { name: { contains: query, mode: "insensitive" as const } } }] } : {}),
      },
      include: { guest: { select: { name: true } }, property: { select: { name: true } } },
      orderBy: { checkIn: "desc" },
      take: 100,
    }),
  );
  const href = (s?: ReservationStatus) => {
    const params = new URLSearchParams();
    if (s) params.set("status", s);
    if (query) params.set("q", query);
    const text = params.toString();
    return text ? `/admin/reservations?${text}` : "/admin/reservations";
  };
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Bookings" description="Every booking, newest check-in first. Click a name to open it." actions={can(m.role, "reservation:write") && <Link href="/admin/reservations/new" className="btn btn-primary"><Plus className="size-4" aria-hidden /> Add a booking</Link>} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter by status" className="segmented no-scrollbar">
          <Link href={href()} aria-current={!filter ? "true" : undefined}>All</Link>
          {STATUSES.map((s) => <Link key={s} href={href(s)} aria-current={filter === s ? "true" : undefined}>{label(s)}</Link>)}
        </nav>
        <form action="/admin/reservations" role="search" className="flex gap-2">
          {filter && <input type="hidden" name="status" value={filter} />}
          <input className="input w-56" type="search" name="q" defaultValue={query} placeholder="Guest name or booking code" aria-label="Search bookings" />
          <button type="submit" className="btn btn-secondary"><Search className="size-4" aria-hidden /> Search</button>
        </form>
      </div>
      {rows.length === 0 ? (
        <EmptyState message={query ? "No bookings match that search." : filter ? "No bookings with this status." : "No bookings yet. They appear here from your booking emails, or when you add one."} action={can(m.role, "reservation:write") ? { href: "/admin/reservations/new", label: "Add a booking" } : undefined} />
      ) : (
        <div className="panel overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Guest</th><th scope="col">Home</th><th scope="col">Check-in</th><th scope="col">Check-out</th>
                <th scope="col" className="!text-right">Nights</th><th scope="col" className="!text-right">Total</th><th scope="col">Source</th><th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap"><Link href={`/admin/reservations/${r.id}`} className="font-semibold text-primary hover:underline">{r.guest.name}</Link><span className="block text-xs text-muted-foreground">{r.code}</span></td>
                  <td>{r.property.name}</td>
                  <td className="whitespace-nowrap tabular-nums">{formatDateShort(toISODate(r.checkIn))}</td>
                  <td className="whitespace-nowrap tabular-nums">{formatDateShort(toISODate(r.checkOut))}</td>
                  <td className="text-right tabular-nums">{r.nights}</td>
                  <td className="text-right whitespace-nowrap tabular-nums">{formatINR(Number(r.total))}</td>
                  <td><SourceTag source={r.source} /></td>
                  <td><Badge tone={TONE[r.status]}>{label(r.status)}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length === 100 && <p className="text-xs text-muted-foreground">Showing the 100 latest. Search to find an older one.</p>}
    </div>
  );
}
