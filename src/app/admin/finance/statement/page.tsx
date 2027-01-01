import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { PrintStatementButton, StatementEmailSwitch, StatementFilters } from "@/bo/components/admin/statement-controls";
import { EmptyState } from "@/bo/components/site/empty-state";
import { requirePortfolioAccess } from "@/bo/lib/auth/guards";
import { FINANCE_ROLES } from "@/bo/lib/auth/roles";
import { db } from "@/bo/lib/db";
import { syncLedger } from "@/bo/lib/finance/ledger";
import { operatingProperty } from "@/bo/lib/property/back-office";
import { FIRST_EMAILED_MONTH } from "@/lib/jobs/statements";
import { isMonth, monthName, monthRange, rupees, shiftMonth, todayIn } from "@/lib/statement/build";
import { loadStatement, type LoadedStatement } from "@/lib/statement/load";

export const dynamic = "force-dynamic";

const dayMonth = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const fullDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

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

function Figure({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className={`tabular-nums ${strong ? "text-2xl font-semibold text-primary" : "text-base font-medium text-foreground"}`}>{value}</dd>
    </div>
  );
}

const COLUMNS = "grid grid-cols-[1fr_auto] gap-x-4 sm:grid-cols-[4rem_1fr_7rem_7rem_7rem]";

function StatementSheet({ statement, running }: { statement: LoadedStatement; running: boolean }) {
  const { from, to } = monthRange(statement.month);
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const owner = statement.owner;
  const closing = statement.net;

  return (
    <article className="soft-card overflow-hidden print:border-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border p-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Statement for {monthName(statement.month)}</p>
          <h2 className="font-heading text-base text-foreground">{statement.business}</h2>
          {owner && <p className="text-sm text-foreground">Prepared for {owner}</p>}
        </div>
        <p className="text-xs text-muted-foreground sm:text-right">
          {fullDate(day(from))} to {fullDate(day(to))}
          <br />
          Made on {fullDate(statement.today)}
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-4 border-b border-border p-6 sm:grid-cols-4">
        <Figure label="Money in" value={rupees(statement.moneyIn)} />
        <Figure label="Money out" value={rupees(statement.moneyOut)} />
        <Figure label="Left over" value={rupees(statement.net)} strong={!owner} />
        {owner ? (
          <Figure label="Your share" value={statement.share === null ? "Not set" : rupees(statement.share)} strong />
        ) : (
          <Figure label="Booked" value={`${statement.nights} nights · ${statement.occupancy}%`} />
        )}
      </dl>

      {(running || statement.hasSample) && (
        <p className="border-b border-border bg-muted/50 px-6 py-2 text-xs text-muted-foreground">
          {running && "This month is still running, so these figures will change. "}
          {running && statement.upcoming > 0 && `${rupees(statement.upcoming)} of the money in is for guests who have not arrived yet. `}
          {statement.hasSample && "Your test data is included here. It is left out of the email."}
        </p>
      )}

      <section aria-label="Every line" className="text-sm">
        <div className={`${COLUMNS} hidden border-b border-border px-6 py-2 text-xs uppercase tracking-wider text-muted-foreground sm:grid`}>
          <span>Date</span>
          <span>Details</span>
          <span className="text-right">Money in</span>
          <span className="text-right">Money out</span>
          <span className="text-right">Balance</span>
        </div>
        <div className={`${COLUMNS} border-b border-border px-6 py-2 text-muted-foreground`}>
          <span className="hidden sm:block">{dayMonth(day(from))}</span>
          <span>Opening balance</span>
          <span className="hidden sm:block" />
          <span className="hidden sm:block" />
          <span className="text-right tabular-nums">{rupees(0)}</span>
        </div>
        {statement.lines.map((line, i) => (
          <div key={i} className={`${COLUMNS} break-inside-avoid border-b border-border px-6 py-2`}>
            <span className="hidden text-muted-foreground sm:block">{dayMonth(line.date)}</span>
            <span className="min-w-0">
              <span className="block text-foreground">{line.title}</span>
              <span className="block text-xs text-muted-foreground">
                <span className="sm:hidden">{dayMonth(line.date)} · </span>
                {[line.home, line.detail].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className={`hidden text-right tabular-nums sm:block ${line.moneyIn ? "text-foreground" : "text-transparent"}`}>
              {line.moneyIn ? rupees(line.moneyIn) : ""}
            </span>
            <span className="hidden text-right tabular-nums text-foreground sm:block">{line.moneyOut ? rupees(line.moneyOut) : ""}</span>
            <span className="text-right tabular-nums">
              <span className={`block sm:hidden ${line.moneyIn ? "text-foreground" : "text-destructive"}`}>
                {line.moneyIn ? `+ ${rupees(line.moneyIn)}` : `- ${rupees(line.moneyOut)}`}
              </span>
              <span className="block text-xs text-muted-foreground sm:text-sm sm:text-foreground">{rupees(line.balance)}</span>
            </span>
          </div>
        ))}
        {statement.lines.length === 0 && (
          <p className="border-b border-border px-6 py-6 text-center text-muted-foreground">No money came in or went out this month.</p>
        )}
        <div className={`${COLUMNS} border-b border-border px-6 py-4 font-medium text-foreground`}>
          <span className="hidden sm:block">{dayMonth(day(to))}</span>
          <span>Closing balance</span>
          <span className="hidden text-right tabular-nums sm:block">{rupees(statement.moneyIn)}</span>
          <span className="hidden text-right tabular-nums sm:block">{rupees(statement.moneyOut)}</span>
          <span className="text-right tabular-nums">{rupees(closing)}</span>
        </div>
      </section>

      {statement.homes.length > 0 && (
        <section className="overflow-x-auto p-6">
          <h3 className="font-heading text-base text-foreground">By home</h3>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wider text-muted-foreground">
                <th className="py-2 text-left font-normal">Home</th>
                <th className="py-2 pl-4 text-right font-normal">Stays</th>
                <th className="py-2 pl-4 text-right font-normal">Nights</th>
                <th className="py-2 pl-4 text-right font-normal">Money in</th>
                <th className="py-2 pl-4 text-right font-normal">Money out</th>
                <th className="py-2 pl-4 text-right font-normal">Left over</th>
                {owner && <th className="py-2 pl-4 text-right font-normal">Your share</th>}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {statement.homes.map((h) => (
                <tr key={h.id} className="border-t border-border">
                  <td className="py-2">{h.name}</td>
                  <td className="py-2 pl-4 text-right">{h.stays}</td>
                  <td className="py-2 pl-4 text-right">{h.nights} ({h.occupancy}%)</td>
                  <td className="py-2 pl-4 text-right">{rupees(h.moneyIn)}</td>
                  <td className="py-2 pl-4 text-right">{rupees(h.moneyOut)}</td>
                  <td className="py-2 pl-4 text-right font-medium">{rupees(h.net)}</td>
                  {owner && (
                    <td className="py-2 pl-4 text-right font-medium">
                      {h.share === null ? "Not set" : `${rupees(h.share)} (${h.sharePercent}%)`}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {statement.sources.length > 0 && (
        <section className="border-t border-border p-6">
          <h3 className="font-heading text-base text-foreground">Where stays came from</h3>
          <ul className="mt-2 text-sm">
            {statement.sources.map((s) => (
              <li key={s.source} className="flex justify-between gap-4 border-t border-border py-2 first:border-t-0">
                <span>{s.source} · {s.stays} {s.stays === 1 ? "stay" : "stays"}</span>
                <span className="tabular-nums">{rupees(s.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="border-t border-border p-6 text-xs text-muted-foreground">
        A stay counts on its check-in day. Refundable deposits are left out. This is made from the bookings and
        expenses recorded in Occupi; it is not a tax invoice or a bank record.
      </footer>
    </article>
  );
}
