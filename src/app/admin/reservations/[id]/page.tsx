import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { SourceTag } from "@/components/admin/today-list";
import { requireMembership } from "@/lib/auth/guards";
import { assertCan, can, NotFoundError } from "@/lib/auth/permissions";
import { toISODate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import { formatDateShort, formatINR } from "@/lib/format";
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
  const row = (k: string, v: React.ReactNode) => <div className="flex justify-between gap-4 py-3"><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 text-right font-semibold break-words">{v}</dd></div>;
  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <p>
        <Link className="link" href="/admin/reservations">All bookings</Link>
      </p>
      <PageHeader title={r.guest.name} description={`${r.property.name}, booking ${r.code}`} actions={<><SourceTag source={r.source} /><Badge tone={r.status === "CONFIRMED" ? "success" : r.status === "PENDING" ? "warning" : "neutral"}>{r.status.replace("_", " ").toLowerCase()}</Badge></>} />
      <div className="panel grid grid-cols-3 gap-px overflow-hidden bg-border">
        <Stat label="Check-in" value={<span className="text-xl">{formatDateShort(toISODate(r.checkIn))}</span>} />
        <Stat label="Check-out" value={<span className="text-xl">{formatDateShort(toISODate(r.checkOut))}</span>} />
        <Stat label={r.nights === 1 ? "Night" : "Nights"} value={<span className="text-xl">{r.nights}</span>} />
      </div>
      <Card>
        <dl className="-my-3 divide-y divide-border">
          {row("Guests", r.adults + r.children)}
          {row("Room", r.unit.name)}
          {row("Phone", r.guest.phone ? <><a className="link" href={`tel:${r.guest.phone}`}>{r.guest.phone}</a> <a className="link ml-2" href={`https://wa.me/${r.guest.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">WhatsApp</a></> : "Not given")}
          {row("Email", r.guest.email ?? "Not given")}
          {row("Total", formatINR(Number(r.total)))}
        </dl>
      </Card>
      {can(m.role, "reservation:write") && <ReservationActions key={`${toISODate(r.checkIn)}-${toISODate(r.checkOut)}`} id={r.id} status={r.status} checkIn={toISODate(r.checkIn)} checkOut={toISODate(r.checkOut)} />}
    </div>
  );
}
