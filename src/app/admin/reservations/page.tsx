import { Plus } from "lucide-react";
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
import { formatDateShort } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUSES: ReservationStatus[] = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"];
const TONE = { PENDING: "warning", CONFIRMED: "success", COMPLETED: "neutral", CANCELLED: "danger", NO_SHOW: "danger" } as const;

export default async function ReservationsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  assertCan(actor, "reservation:read");
  const { status } = await searchParams;
  const filter = STATUSES.find((s) => s === status);
  const rows = await withTenant(actor, (tx) =>
    tx.reservation.findMany({
      where: { ...(filter ? { status: filter } : {}), property: { isSample: false } },
      include: { guest: { select: { name: true } }, property: { select: { name: true } } },
      orderBy: { checkIn: "desc" },
      take: 100,
    }),
  );
  const chip = (active: boolean) => cn("inline-flex h-11 shrink-0 items-center rounded-full border px-4 font-medium", active ? "border-ink bg-ink text-white" : "border-input bg-card hover:bg-muted");
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Reservations" actions={can(m.role, "reservation:write") && <Link href="/admin/reservations/new" className="btn btn-primary"><Plus className="size-4" aria-hidden /> Add a booking</Link>} />
      <nav aria-label="Filter by status" className="no-scrollbar flex gap-2 overflow-x-auto">
        <Link href="/admin/reservations" className={chip(!filter)} aria-current={!filter ? "true" : undefined}>All</Link>
        {STATUSES.map((s) => <Link key={s} href={`/admin/reservations?status=${s}`} className={chip(filter === s)} aria-current={filter === s ? "true" : undefined}>{s.replace("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase())}</Link>)}
      </nav>
      {rows.length === 0 ? (
        <EmptyState message={filter ? "No reservations with this status." : "No reservations yet. They appear here from your booking emails, or when you add one."} action={can(m.role, "reservation:write") ? { href: "/admin/reservations/new", label: "Add a booking" } : undefined} />
      ) : (
        <ul className="panel divide-y divide-border overflow-hidden">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/reservations/${r.id}`} className="grid min-h-16 grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted md:grid-cols-[1.4fr_1fr_9rem_7rem]">
                <span className="min-w-0">
                  <span className="block text-lg leading-snug font-semibold">{r.guest.name}</span>
                  <span className="block truncate text-sm text-muted-foreground">{r.property.name}, {r.code}</span>
                </span>
                <span className="col-start-1 text-sm tabular-nums md:col-start-auto">{formatDateShort(toISODate(r.checkIn))} to {formatDateShort(toISODate(r.checkOut))}, {r.nights} night{r.nights === 1 ? "" : "s"}</span>
                <span className="col-start-2 row-start-1 justify-self-end md:col-start-auto md:row-start-auto md:justify-self-start"><SourceTag source={r.source} /></span>
                <span className="col-start-2 justify-self-end md:col-start-auto"><Badge tone={TONE[r.status]}>{r.status.replace("_", " ").toLowerCase()}</Badge></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
