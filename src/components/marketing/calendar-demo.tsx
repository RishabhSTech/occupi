/** An illustration, labelled as one: a sample week with each booking source in its own colour. */
const ROWS: { name: string; cells: (null | { label: string; tone: string; span: number })[] }[] = [
  { name: "Sea View Villa", cells: [{ label: "Direct", tone: "bg-emerald-600", span: 3 }, null, { label: "Airbnb", tone: "bg-rose-500", span: 3 }] },
  { name: "Hill Cottage", cells: [null, { label: "Booking.com", tone: "bg-blue-600", span: 2 }, { label: "Blocked", tone: "bg-stone-400", span: 1 }, null, { label: "Direct", tone: "bg-emerald-600", span: 2 }] },
  { name: "Lake Studio", cells: [{ label: "Agoda", tone: "bg-indigo-600", span: 4 }, null, null, { label: "Direct", tone: "bg-emerald-600", span: 1 }] },
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function CalendarDemo() {
  return (
    <section aria-labelledby="demo-title" className="mx-auto max-w-5xl px-4 py-10">
      <h2 id="demo-title" className="text-center text-2xl font-semibold sm:text-3xl">One calendar for every booking</h2>
      <p className="mx-auto mt-2 max-w-xl text-center text-muted-foreground">Each colour is where the booking came from. Dates booked on one channel are blocked on the rest.</p>
      <figure className="mt-6 overflow-x-auto rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="min-w-[560px]">
          <div className="grid grid-cols-[8rem_repeat(7,1fr)] gap-1 text-center text-xs text-muted-foreground">
            <span />{DAYS.map((d) => <span key={d}>{d}</span>)}
          </div>
          {ROWS.map((r) => (
            <div key={r.name} className="mt-1 grid grid-cols-[8rem_repeat(7,1fr)] items-center gap-1">
              <span className="truncate text-sm font-medium">{r.name}</span>
              {r.cells.map((c, i) => c
                ? <span key={i} style={{ gridColumn: `span ${c.span}` }} className={`flex h-10 items-center justify-center rounded-md text-xs font-medium text-white ${c.tone}`}>{c.label}</span>
                : <span key={i} className="h-10 rounded-md bg-secondary" />)}
            </div>
          ))}
        </div>
        <figcaption className="mt-3 text-xs text-muted-foreground">Illustration with sample data.</figcaption>
      </figure>
    </section>
  );
}
