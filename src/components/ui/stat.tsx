import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** One figure in a strip. Put several inside a panel with dividers. */
export function Stat({ label, value, hint, icon: Icon, className }: { label: string; value: React.ReactNode; hint?: string; icon?: LucideIcon; className?: string }) {
  return (
    <div className={cn("min-w-0 bg-card px-4 py-3", className)}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {Icon && <Icon className="size-3.5 shrink-0" aria-hidden />}
        {label}
      </p>
      <p className="mt-1 text-2xl leading-tight font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-primary">{hint}</p>}
    </div>
  );
}
