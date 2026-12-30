import type { NightPrice } from "@/bo/lib/pricing/engine";
import {
  CEILING_LABEL,
  DEMAND_HIGH_LABEL,
  DEMAND_LOW_LABEL,
  FLOOR_LABEL,
  GAP_NIGHT_LABEL,
} from "@/bo/lib/pricing/engine";
import { formatDateShort, formatINR } from "@/bo/lib/format";

function chipClass(label: string) {
  if (label.startsWith(DEMAND_HIGH_LABEL)) return "bg-chart-1/15 text-chart-1";
  if (label.startsWith(DEMAND_LOW_LABEL) || label.startsWith(GAP_NIGHT_LABEL)) return "bg-chart-2/15 text-chart-2";
  if (label === FLOOR_LABEL || label === CEILING_LABEL) return "bg-amber-500/15 text-amber-700 dark:text-amber-400";
  return "bg-muted text-muted-foreground";
}

/** Upcoming nights with their final price and what moved it. */
export function NightPriceList({ nights }: { nights: NightPrice[] }) {
  return (
    <ul className="mt-4 space-y-2">
      {nights.map((night) => {
        const changed = night.price !== night.basePrice;
        const up = night.price > night.basePrice;
        return (
          <li key={night.date} className="flex items-start justify-between gap-4 text-sm">
            <span className="flex min-w-0 flex-wrap items-center gap-2 text-muted-foreground">
              <span className="w-20 shrink-0">{formatDateShort(night.date)}</span>
              {night.appliedRules.map((label) => (
                <span key={label} className={`rounded-full px-2 py-1 text-xs font-medium ${chipClass(label)}`}>
                  {label}
                </span>
              ))}
            </span>
            <span
              className={
                changed
                  ? `shrink-0 font-medium tabular-nums ${up ? "text-chart-1" : "text-chart-2"}`
                  : "shrink-0 tabular-nums text-foreground"
              }
            >
              {formatINR(night.price)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
