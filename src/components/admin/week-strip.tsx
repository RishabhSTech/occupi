const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function WeekStrip({ days }: { days: { date: string; occupiedUnits: number; totalUnits: number }[] }) {
  return (
    <ol aria-label="Next seven nights" className="panel grid grid-cols-7 gap-1.5 p-3 sm:gap-3 sm:p-5">
      {days.map((d) => {
        const pct = d.totalUnits === 0 ? 0 : Math.round((d.occupiedUnits / d.totalUnits) * 100);
        const date = new Date(`${d.date}T00:00:00Z`);
        return (
          <li key={d.date} className="text-center">
            <div className="flex h-24 items-end overflow-hidden rounded-lg bg-mist" role="img" aria-label={`${d.occupiedUnits} of ${d.totalUnits} units booked`}>
              <div className="w-full bg-primary" style={{ height: `${pct}%` }} />
            </div>
            <p className="mt-1.5 text-sm font-semibold tabular-nums">{d.occupiedUnits}/{d.totalUnits}</p>
            <p className="text-xs text-muted-foreground">{DAY[date.getUTCDay()]} {date.getUTCDate()}</p>
          </li>
        );
      })}
    </ol>
  );
}
