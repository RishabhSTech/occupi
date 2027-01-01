import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { PrintStatementButton, StatementEmailSwitch, StatementFilters } from "@/bo/components/admin/statement-controls";
import { StatementSheet } from "@/bo/components/admin/statement-sheet";
import { EmptyState } from "@/bo/components/site/empty-state";
import { requirePortfolioAccess } from "@/bo/lib/auth/guards";
import { FINANCE_ROLES } from "@/bo/lib/auth/roles";
import { db } from "@/bo/lib/db";
import { syncLedger } from "@/bo/lib/finance/ledger";
import { operatingProperty } from "@/bo/lib/property/back-office";
import { FIRST_EMAILED_MONTH } from "@/lib/jobs/statements";
import { isMonth, monthName, shiftMonth, todayIn } from "@/lib/statement/build";
import { loadStatement } from "@/lib/statement/load";

export const dynamic = "force-dynamic";

export default async function StatementPage({ searchParams }: PageProps<"/admin/finance/statement">) {
  const { user } = await requirePortfolioAccess(FINANCE_ROLES);
  await syncLedger();
  const params = await searchParams;

  const organization = await db.organization.findUniqueOrThrow({
    where: { id: user.organizationId },
    select: { timezone: true, statementEmail: true },
  });
  const thisMonth = todayIn(organization.timezone).slice(0, 7);
  // A statement is for a month that has finished, so that is the one shown first.
  const month = isMonth(params.month) && params.month <= thisMonth ? params.month : shiftMonth(thisMonth, -1);
  const ownerId = typeof params.owner === "string" ? params.owner : "";
  const homeId = !ownerId && typeof params.home === "string" ? params.home : "";

  const [statement, homes, owners] = await Promise.all([
    db.$transaction((tx) =>
      loadStatement(tx, { organizationId: user.organizationId, month, homeId: homeId || undefined, ownerId: ownerId || undefined }),
    ),
    db.property.findMany({ where: operatingProperty, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.stakeholder.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  const months = Array.from({ length: 18 }, (_, i) => shiftMonth(thisMonth, -i));
  if (!months.includes(month)) months.push(month);
  const firstSend = `1 ${monthName(shiftMonth(thisMonth > FIRST_EMAILED_MONTH ? thisMonth : FIRST_EMAILED_MONTH, 1))}`;

  return (
    <AdminPage>
      <PageHeader
        title="Monthly statement"
        description="Every rupee in and out for the month, line by line."
        actions={<PrintStatementButton />}
      />

      <div className="mt-6 space-y-4">
        <StatementFilters
          month={month}
          home={homeId}
          owner={ownerId}
          months={months.map((m) => ({ value: m, label: m === thisMonth ? `${monthName(m)} (so far)` : monthName(m) }))}
          homes={homes.map((h) => ({ value: h.id, label: h.name }))}
          owners={owners.map((o) => ({ value: o.id, label: o.name }))}
        />

        {statement ? (
          <StatementSheet statement={statement} running={month === thisMonth} />
        ) : (
          <EmptyState title="That owner is no longer here" description="Pick another name above." />
        )}

        {!ownerId && (
          <StatementEmailSwitch
            on={organization.statementEmail}
            next={`It comes to the business owner's email on the 1st. The next one is ${firstSend}.`}
          />
        )}
      </div>
    </AdminPage>
  );
}
