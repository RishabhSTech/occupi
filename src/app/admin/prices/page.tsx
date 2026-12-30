import Link from "next/link";
import { TestDataNote } from "@/components/admin/test-data-note";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { addDays, toISODate, todayIST } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import { formatDateShort, formatINR } from "@/lib/format";
import { hasTestData } from "@/lib/onboarding/test-data";
import { RemovePrice, SpecialPriceForm, WeekendForm } from "./price-forms";

/** Joins nights in a row with the same price into one line, at most 62 nights long. */
function ranges(rates: { date: Date; price: unknown }[]) {
  const out: { first: Date; last: Date; price: number; nights: number }[] = [];
  for (const r of rates) {
    const price = Number(r.price);
    const prev = out[out.length - 1];
    if (prev && prev.price === price && prev.nights < 62 && toISODate(addDays(prev.last, 1)) === toISODate(r.date)) {
      prev.last = r.date;
      prev.nights += 1;
    } else out.push({ first: r.date, last: r.date, price, nights: 1 });
  }
  return out;
}

export default async function PricesPage() {
  const m = await requireMembership();
  if (!can(m.role, "pricing:write")) {
    return (<><PageHeader title="Prices" /><EmptyState message="Only owners and managers can change prices." /></>);
  }
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const [homes, testing] = await Promise.all([
    withTenant(actor, (tx) =>
      tx.property.findMany({
        where: { status: { not: "ARCHIVED" } },
        orderBy: { createdAt: "asc" },
        select: {
          id: true, name: true, basePrice: true,
          pricingRules: { where: { type: "WEEKEND" }, select: { adjustmentValue: true } },
          dailyRates: { where: { date: { gte: todayIST() } }, orderBy: { date: "asc" }, take: 370, select: { date: true, price: true } },
        },
      }),
    ),
    hasTestData(actor),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Prices" description="A special price wins over the weekend price, which adds to the usual price." />
      {testing && <TestDataNote />}
      {homes.length === 0 ? <EmptyState message="Add a home first, then set its prices." action={{ href: "/admin/properties", label: "Add a home" }} /> : (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          {homes.map((h) => (
            <section key={h.id} aria-label={h.name} className="panel flex flex-col gap-4 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2>{h.name}</h2>
                <p>Usual price <strong className="tabular-nums">{formatINR(Number(h.basePrice))}</strong> a night. <Link className="link" href={`/admin/properties/${h.id}/listing`}>Change</Link></p>
              </div>
              <WeekendForm key={String(h.pricingRules[0]?.adjustmentValue ?? 0)} propertyId={h.id} percent={Number(h.pricingRules[0]?.adjustmentValue ?? 0)} />
              <div className="flex flex-col gap-3 border-t border-border pt-4">
                <h2>Special prices for festivals and holidays</h2>
                <SpecialPriceForm propertyId={h.id} />
                {h.dailyRates.length > 0 && (
                  <ul className="divide-y divide-border">
                    {ranges(h.dailyRates).map((r) => (
                      <li key={toISODate(r.first)} className="flex items-center justify-between gap-3 py-2">
                        <span>{r.nights === 1 ? formatDateShort(toISODate(r.first)) : `${formatDateShort(toISODate(r.first))} to ${formatDateShort(toISODate(r.last))}`}: <strong className="tabular-nums">{formatINR(r.price)}</strong> a night</span>
                        <RemovePrice propertyId={h.id} first={toISODate(r.first)} last={toISODate(r.last)} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
