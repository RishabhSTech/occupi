const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function WeekStrip({ days }: { days: { date: string; occupiedUnits: number; totalUnits: number }[] }) {
  return (
    <ol aria-label="Next seven nights" className="grid grid-cols-7 gap-2">
      {days.map((d) => {
        const pct = d.totalUnits === 0 ? 0 : Math.round((d.occupiedUnits / d.totalUnits) * 100);
        const date = new Date(`${d.date}T00:00:00Z`);
        return (
          <li key={d.date} className="rounded-lg border border-border bg-card p-2 text-center">
            <p className="text-xs text-muted-foreground">{DAY[date.getUTCDay()]} {date.getUTCDate()}</p>
            <div className="mx-auto mt-2 h-12 w-3 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${d.occupiedUnits} of ${d.totalUnits} units booked`}>
              <div className="w-full bg-primary" style={{ height: `${pct}%`, marginTop: `${100 - pct}%` }} />
            </div>
            <p className="mt-1 text-xs tabular-nums">{d.occupiedUnits}/{d.totalUnits}</p>
          </li>
        );
      })}
    </ol>
  );
}
