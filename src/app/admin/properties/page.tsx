import Link from "next/link";
import { Plus } from "lucide-react";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { Badge } from "@/bo/components/ui/badge";
import { buttonVariants } from "@/bo/components/ui/button";
import { db } from "@/bo/lib/db";
import { buildPL, type TxWithCategory } from "@/bo/lib/finance/calculations";
import { endOfMonthUTC, startOfMonthUTC, todayUTC } from "@/bo/lib/dates";
import { formatINR, formatINRCompact, formatPercent } from "@/bo/lib/format";
import { requireAdminPage, propertyScopeFilter } from "@/bo/lib/auth/guards";
import { OFFICE_ROLES } from "@/bo/lib/auth/roles";
import { testLabelsHidden } from "@/lib/onboarding/demo-labels";

export const dynamic = "force-dynamic";

export default async function PropertiesPage() {
  const quiet = await testLabelsHidden();
  const { scope } = await requireAdminPage(OFFICE_ROLES);
  const today = todayUTC();
  const monthStart = startOfMonthUTC(today);
  const monthEnd = endOfMonthUTC(today);

  const properties = await db.property.findMany({
    where: propertyScopeFilter(scope),
    include: {
      photos: { take: 1, orderBy: { position: "asc" }, select: { url: true } },
      transactions: { select: { amount: true, type: true, category: { select: { name: true } } } },
      units: { select: { id: true } },
    },
    orderBy: { name: "asc" },
  });

  const allUnitIds = properties.flatMap((p) => p.units.map((u) => u.id));
  const nightCounts = await db.inventoryNight.groupBy({
    by: ["unitId"],
    where: {
      unitId: { in: allUnitIds },
      date: { gte: monthStart, lte: monthEnd },
      reservationId: { not: null },
    },
    _count: { _all: true },
  });
  const soldNightsByUnit = new Map(nightCounts.map((n) => [n.unitId, n._count._all]));

  const rows = properties.map((p) => {
    const soldNights = p.units.reduce(
      (sum, u) => sum + (soldNightsByUnit.get(u.id) ?? 0),
      0,
    );
    const availableNights = p.units.length * monthEnd.getUTCDate();
    return {
      property: p,
      pl: buildPL(p.transactions as TxWithCategory[]),
      occupancy:
        availableNights > 0 ? (soldNights / availableNights) * 100 : 0,
    };
  });

  return (
    <AdminPage>
      <PageHeader
        title="Properties"
        description={properties.length === 0 ? "Add your first home to begin." : `${properties.length} ${properties.length === 1 ? "home" : "homes"}.`}
        actions={
          <Link href="/admin/properties/new" className={buttonVariants({ size: "sm" })}>
            <Plus />
            Add property
          </Link>
        }
      />

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map(({ property, pl, occupancy }) => (
          <li key={property.id}>
            <Link
              href={`/admin/properties/${property.id}`}
              className="group block overflow-hidden soft-card transition-colors hover:border-brand-mist"
            >
              {property.photos[0] && (
                <div className="relative aspect-[16/9] overflow-hidden bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={property.photos[0].url} alt={property.name} className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105" />
                </div>
              )}

              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate font-heading text-lg text-primary">
                      {property.name}
                    </h2>
                    <p className="truncate text-xs text-muted-foreground">
                      {[property.locationArea, property.city].filter(Boolean).join(", ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge
                      className={
                        property.status === "ACTIVE"
                          ? "border-chart-1/25 bg-chart-1/10 text-chart-1"
                          : "border-chart-4/25 bg-chart-4/10 text-chart-4"
                      }
                    >
                      {property.status === "ACTIVE" ? "Live" : property.status === "DRAFT" ? "Not live" : "Archived"}
                    </Badge>
                    {property.isSample && !quiet && (
                      <Badge variant="outline" className="text-muted-foreground">test data</Badge>
                    )}
                    {property.excludeFromBackOffice && (
                      <Badge variant="outline" className="text-muted-foreground">
                        hidden from back office
                      </Badge>
                    )}
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border pt-4 text-sm">
                  <Stat label="Type" value={property.propertyType.toLowerCase()} />
                  <Stat
                    label="Occupancy"
                    value={formatPercent(occupancy, 0)}
                  />
                  <Stat
                    label="Net income"
                    value={formatINRCompact(pl.netOperatingIncome)}
                  />
                  <Stat
                    label="Base price"
                    value={formatINR(Number(property.basePrice))}
                  />
                </dl>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-1 truncate capitalize tabular-nums text-foreground">
        {value}
      </dd>
    </div>
  );
}
