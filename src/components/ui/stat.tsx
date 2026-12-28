import { cn } from "@/lib/utils";

/** One figure in a strip. Put several inside a panel with dividers. */
export function Stat({ label, value, hint, className }: { label: string; value: React.ReactNode; hint?: string; className?: string }) {
  return (
    <div className={cn("bg-card p-4 sm:p-5", className)}>
      <p className="font-heading text-4xl font-bold tabular-nums">{value}</p>
      <p className="font-medium text-muted-foreground">{label}</p>
      {hint && <p className="mt-1 text-sm text-primary">{hint}</p>}
    </div>
  );
}
