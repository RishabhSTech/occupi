import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** One figure in a strip. Put several inside a panel with dividers. */
export function Stat({ label, value, hint, icon: Icon, className }: { label: string; value: React.ReactNode; hint?: string; icon?: LucideIcon; className?: string }) {
  return (
    <div className={cn("flex items-start gap-3 bg-card p-4 sm:p-5", className)}>
      {Icon && (
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-mist text-primary">
          <Icon className="size-5" />
        </span>
      )}
      <div className="min-w-0">
        <p className="font-heading text-4xl font-bold tabular-nums">{value}</p>
        <p className="font-medium text-muted-foreground">{label}</p>
        {hint && <p className="mt-1 text-sm text-primary">{hint}</p>}
      </div>
    </div>
  );
}
