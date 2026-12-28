import { cn } from "@/lib/utils";

type Base = { id: string; label: string; hint?: React.ReactNode; error?: string | null; className?: string };

const described = (id: string, hint: unknown, error: unknown) => [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;

function Wrap({ id, label, hint, error, className, children }: Base & { children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-sm font-medium text-destructive">{error}</p>}
    </div>
  );
}

/** Label, control, hint and error wired together for screen readers. */
export function Field({ id, label, hint, error, className, ...input }: Base & React.ComponentProps<"input">) {
  return (
    <Wrap id={id} label={label} hint={hint} error={error} className={className}>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={described(id, hint, error)} className="input" {...input} />
    </Wrap>
  );
}

export function SelectField({ id, label, hint, error, className, children, ...select }: Base & React.ComponentProps<"select">) {
  return (
    <Wrap id={id} label={label} hint={hint} error={error} className={className}>
      <select id={id} aria-invalid={error ? true : undefined} aria-describedby={described(id, hint, error)} className="input" {...select}>
        {children}
      </select>
    </Wrap>
  );
}

export function TextAreaField({ id, label, hint, error, className, ...area }: Base & React.ComponentProps<"textarea">) {
  return (
    <Wrap id={id} label={label} hint={hint} error={error} className={className}>
      <textarea id={id} aria-invalid={error ? true : undefined} aria-describedby={described(id, hint, error)} className="input" {...area} />
    </Wrap>
  );
}
