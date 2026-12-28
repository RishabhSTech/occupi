import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { assertCan, can, NotFoundError } from "@/lib/auth/permissions";
import { toISODate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import { formatINR } from "@/lib/format";
import { ReservationActions } from "./actions";

export default async function ReservationPage({ params }: { params: Promise<{ id: string }> }) {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  assertCan(actor, "reservation:read");
  const { id } = await params;
  const r = await withTenant(actor, (tx) => tx.reservation.findUnique({ where: { id }, include: { guest: true, property: { select: { name: true } }, unit: { select: { name: true } } } })).catch((e) => {
    if (e instanceof NotFoundError) return null;
    throw e;
  });
  if (!r) notFound();
  const row = (k: string, v: React.ReactNode) => <div className="flex justify-between gap-4 py-2 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium">{v}</dd></div>;
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title={r.guest.name} description={`${r.code} · ${r.property.name}`} actions={<Badge tone={r.status === "CONFIRMED" ? "success" : r.status === "PENDING" ? "warning" : "neutral"}>{r.status.replace("_", " ").toLowerCase()}</Badge>} />
      <Card>
        <dl className="divide-y divide-border">
          {row("Check-in", toISODate(r.checkIn))}
          {row("Check-out", toISODate(r.checkOut))}
          {row("Nights", r.nights)}
          {row("Guests", r.adults + r.children)}
          {row("Unit", r.unit.name)}
          {row("Phone", r.guest.phone ?? "Not given")}
          {row("Email", r.guest.email ?? "Not given")}
          {row("Total", formatINR(Number(r.total)))}
        </dl>
      </Card>
      {can(m.role, "reservation:write") && <ReservationActions id={r.id} status={r.status} />}
      <Link className="text-sm underline" href="/admin/reservations">Back to reservations</Link>
    </div>
  );
}
