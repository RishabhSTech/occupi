import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  className,
  hero = false,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "warning" | "critical";
  className?: string;
  /** The one figure to read first: set at 32 instead of 20. */
  hero?: boolean;
}) {
  return (
    <div
      className={cn(
        "group relative overflow-hidden soft-card p-4",
        className,
      )}
      // A gentle wash instead of a hard coloured rule when something needs a look.
      style={
        tone === "critical"
          ? { backgroundColor: "color-mix(in oklch, var(--destructive) 7%, var(--card))" }
          : tone === "warning"
            ? { backgroundColor: "color-mix(in oklch, var(--chart-4) 9%, var(--card))" }
            : undefined
      }
    >
      <div className="flex items-start justify-between gap-2">
        <p className="label-eyebrow leading-tight">{label}</p>
        {Icon && (
          <Icon className="size-4 shrink-0 text-muted-foreground/60" />
        )}
      </div>

      <p
        className={cn(
          "mt-4 font-semibold tracking-[-0.02em] tabular-nums",
          hero ? "text-2xl" : "text-xl",
          tone === "critical" ? "text-destructive" : "text-foreground",
        )}
      >
        {value}
      </p>

      {hint && (
        <p className="mt-2 text-xs leading-snug text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
