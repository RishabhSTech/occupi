import { StatementTabs } from "@/bo/components/admin/statement-tabs";
import { monthName, monthRange, rupees } from "@/lib/statement/build";
import type { LoadedStatement } from "@/lib/statement/load";

const dayMonth = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const fullDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function Figure({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className={`tabular-nums ${strong ? "text-2xl font-semibold text-primary" : "text-base font-medium text-foreground"}`}>{value}</dd>
    </div>
  );
}

const COLUMNS = "grid grid-cols-[1fr_auto] gap-x-4 sm:grid-cols-[4rem_1fr_7rem_7rem_7rem]";

export function StatementSheet({ statement, running }: { statement: LoadedStatement; running: boolean }) {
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

      <StatementTabs
        tabs={[
          {
            id: "entries",
            label: "All entries",
            content: (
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
            ),
          },
          ...(statement.homes.length
            ? [{
                id: "homes",
                label: "By home",
                content: (
                <section className="overflow-x-auto p-6">
                  <h3 className="sr-only font-heading text-base text-foreground print:not-sr-only">By home</h3>
                  <table className="w-full text-sm print:mt-2">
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
                ),
              }]
            : []),
          ...(statement.sources.length
            ? [{
                id: "sources",
                label: "Booking sites",
                content: (
                <section className="p-6 print:border-t print:border-border">
                  <h3 className="sr-only font-heading text-base text-foreground print:not-sr-only">Where stays came from</h3>
                  <ul className="text-sm print:mt-2">
                    {statement.sources.map((s) => (
                      <li key={s.source} className="flex justify-between gap-4 border-t border-border py-2 first:border-t-0">
                        <span>{s.source} · {s.stays} {s.stays === 1 ? "stay" : "stays"}</span>
                        <span className="tabular-nums">{rupees(s.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
                ),
              }]
            : []),
        ]}
      />

      <footer className="border-t border-border p-6 text-xs text-muted-foreground">
        A stay counts on its check-in day. Refundable deposits are left out. This is made from the bookings and
        expenses recorded in Occupi; it is not a tax invoice or a bank record.
      </footer>
    </article>
  );
}
