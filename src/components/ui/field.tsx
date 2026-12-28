import { cn } from "@/lib/utils";

/** Label, control, hint and error wired together for screen readers. */
export function Field({ id, label, hint, error, className, ...input }: { id: string; label: string; hint?: string; error?: string | null } & React.ComponentProps<"input">) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className="h-11 rounded-lg border border-input bg-card px-3 text-base" {...input} />
      {hint && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
