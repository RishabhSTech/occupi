import Link from "next/link";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { Badge } from "@/bo/components/ui/badge";
import { Panel } from "@/bo/components/admin/panel";
import { EmptyState } from "@/bo/components/site/empty-state";
import { syncLedger } from "@/bo/lib/finance/ledger";
import { db } from "@/bo/lib/db";
import { buildCapitalPosition, buildPL, type TxWithCategory } from "@/bo/lib/finance/calculations";
import { formatINRCompact, formatPercent } from "@/bo/lib/format";

import { requirePortfolioAccess } from "@/bo/lib/auth/guards";
import { FINANCE_ROLES } from "@/bo/lib/auth/roles";
import { AddOwnerForm, RemoveOwnerButton } from "./owner-forms";

export const dynamic = "force-dynamic";

export default async function StakeholdersPage() {
  await requirePortfolioAccess(FINANCE_ROLES);
  await syncLedger();
  const properties = await db.property.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } });
  const stakeholders = await db.stakeholder.findMany({
    include: {
      properties: {
        include: {
          property: {
            include: { transactions: { include: { category: true } } },
          },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return (
    <AdminPage>
      <PageHeader
        title="Owners"
        description="Home owners and investors, what they put in and what their home has earned."
      />

      <div className="mt-6 space-y-6">
        {stakeholders.length === 0 && (
          <EmptyState title="No owners yet" description="If someone else owns or funds a home, add them below to see what it earns for them." />
        )}
        {stakeholders.map((s) => {
          const totals = s.properties.reduce(
            (acc, link) => {
              const txs = link.property.transactions as TxWithCategory[];
              const pl = buildPL(txs);
              return {
                invested: acc.invested + Number(link.investmentAmount),
                net: acc.net + pl.netOperatingIncome,
              };
            },
            { invested: 0, net: 0 },
          );

          return (
            <section
              key={s.id}
              className="soft-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border p-6">
                <div>
                  <h2 className="font-heading text-lg text-primary">
                    {s.name}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {s.email ?? s.phone ?? "No contact on file"}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <Badge className="border-chart-3/25 bg-chart-3/10 text-chart-3">
                    {s.type.toLowerCase()}
                  </Badge>
                  <span className="text-sm tabular-nums text-muted-foreground">
                    {formatINRCompact(totals.invested)} invested ·{" "}
                    <span className="font-medium text-foreground">
                      {formatINRCompact(totals.net)} net
                    </span>
                  </span>
                  <Link href={`/admin/finance/statement?owner=${s.id}`} className="text-sm font-medium text-primary hover:underline">
                    Statement
                  </Link>
                  <RemoveOwnerButton id={s.id} name={s.name} />
                </div>
              </div>

              <ul className="divide-y divide-border">
                {s.properties.map((link) => {
                  const txs = link.property.transactions as TxWithCategory[];
                  const pl = buildPL(txs);
                  const capital = buildCapitalPosition(txs);

                  return (
                    <li
                      key={link.id}
                      className="flex flex-wrap items-center justify-between gap-4 p-6"
                    >
                      <div>
                        <Link
                          href={`/admin/finance/property/${link.propertyId}`}
                          className="text-sm font-medium text-foreground hover:text-primary"
                        >
                          {link.property.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {formatINRCompact(Number(link.investmentAmount))}{" "}
                          invested
                          {link.ownershipPercent !== null &&
                            ` · ${Number(link.ownershipPercent)}% held`}
                        </p>
                      </div>
                      <div className="flex gap-6 text-sm">
                        <span className="tabular-nums text-muted-foreground">
                          Net{" "}
                          <span className="font-medium text-foreground">
                            {formatINRCompact(pl.netOperatingIncome)}
                          </span>
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          ROI{" "}
                          <span className="font-medium text-foreground">
                            {formatPercent(capital.roiPercent)}
                          </span>
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {properties.length > 0 && (
          <Panel title="Add an owner or investor">
            <AddOwnerForm properties={properties} />
          </Panel>
        )}
      </div>
    </AdminPage>
  );
}
