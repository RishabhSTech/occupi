import { Search } from "lucide-react";
import Link from "next/link";
import { TestDataNote } from "@/components/admin/test-data-note";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { assertCan, can } from "@/lib/auth/permissions";
import { toISODate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import { formatDateShort, formatINR } from "@/lib/format";
import { hasTestData } from "@/lib/onboarding/test-data";

export default async function GuestsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  assertCan(actor, "reservation:write");
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 80) : "";
  const [guests, testing] = await Promise.all([
    withTenant(actor, (tx) =>
      tx.guest.findMany({
        where: query ? { OR: [{ name: { contains: query, mode: "insensitive" as const } }, { phone: { contains: query } }, { email: { contains: query, mode: "insensitive" as const } }] } : {},
        include: { reservations: { where: { status: { notIn: ["CANCELLED", "NO_SHOW"] } }, select: { id: true, checkIn: true, total: true }, orderBy: { checkIn: "desc" } } },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
    ),
    hasTestData(actor),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Guests" description="Guests are added for you when you save a booking." />
      {testing && can(m.role, "property:write") && <TestDataNote />}
      <form action="/admin/guests" role="search" className="flex gap-2">
        <input className="input max-w-sm" type="search" name="q" defaultValue={query} placeholder="Name, phone or email" aria-label="Search guests" />
        <button type="submit" className="btn btn-secondary"><Search className="size-4" aria-hidden /> Search</button>
      </form>
      {guests.length === 0 ? (
        <EmptyState message={query ? "No guest matches that search." : "No guests yet. Your first booking adds one."} action={{ href: "/admin/reservations/new", label: "Add a booking" }} />
      ) : (
        <div className="panel overflow-x-auto">
          <table className="table">
            <thead>
              <tr><th scope="col">Guest</th><th scope="col">Phone</th><th scope="col">Email</th><th scope="col" className="!text-right">Stays</th><th scope="col">Latest stay</th><th scope="col" className="!text-right">Total value</th></tr>
            </thead>
            <tbody>
              {guests.map((g) => (
                <tr key={g.id}>
                  <td className="font-semibold">{g.name}</td>
                  <td className="whitespace-nowrap">{g.phone ? <><a className="link" href={`tel:${g.phone}`}>{g.phone}</a> <a className="link ml-2" href={`https://wa.me/${g.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">WhatsApp</a></> : "Not given"}</td>
                  <td>{g.email ?? "Not given"}</td>
                  <td className="text-right tabular-nums">{g.reservations.length}</td>
                  <td className="whitespace-nowrap">{g.reservations[0] ? <Link className="link" href={`/admin/reservations/${g.reservations[0].id}`}>{formatDateShort(toISODate(g.reservations[0].checkIn))}</Link> : "None"}</td>
                  <td className="text-right tabular-nums">{formatINR(g.reservations.reduce((n, r) => n + Number(r.total), 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
