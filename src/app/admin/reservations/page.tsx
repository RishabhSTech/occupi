import Link from "next/link";
import type { ReservationStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SOURCE_LABEL } from "@/components/admin/today-list";
import { requireMembership } from "@/lib/auth/guards";
import { assertCan, can } from "@/lib/auth/permissions";
import { toISODate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";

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
  const chip = (active: boolean) => `inline-flex h-11 items-center rounded-full border px-4 text-sm ${active ? "border-primary bg-accent font-medium" : "border-border bg-card"}`;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Reservations" actions={can(m.role, "reservation:write") && <Link href="/admin/reservations/new" className="inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">Add a booking</Link>} />
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        <Link href="/admin/reservations" className={chip(!filter)} aria-current={!filter ? "true" : undefined}>All</Link>
        {STATUSES.map((s) => <Link key={s} href={`/admin/reservations?status=${s}`} className={chip(filter === s)} aria-current={filter === s ? "true" : undefined}>{s.replace("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase())}</Link>)}
      </nav>
      {rows.length === 0 ? (
        <EmptyState message="No reservations here yet." action={can(m.role, "reservation:write") ? { href: "/admin/reservations/new", label: "Add a booking" } : undefined} />
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/reservations/${r.id}`} className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 hover:bg-muted">
                <span>
                  <span className="block font-medium">{r.guest.name} <span className="font-normal text-muted-foreground">· {r.code}</span></span>
                  <span className="block text-sm text-muted-foreground">{r.property.name} · {toISODate(r.checkIn)} to {toISODate(r.checkOut)} · {r.nights} night{r.nights === 1 ? "" : "s"}</span>
                </span>
                <span className="flex flex-col items-end gap-1"><Badge tone={TONE[r.status]}>{r.status.replace("_", " ").toLowerCase()}</Badge><Badge>{SOURCE_LABEL[r.source]}</Badge></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
