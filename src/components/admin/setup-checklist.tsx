import Link from "next/link";
import type { Checklist } from "@/lib/onboarding/checklist";

export function SetupChecklist({ checklist }: { checklist: Checklist }) {
  if (checklist.doneCount >= checklist.total) return null;
  const pct = Math.round((checklist.doneCount / checklist.total) * 100);
  return (
    <section aria-label="Setup checklist" className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <h2 className="text-base font-semibold">Finish setting up: {checklist.doneCount} of {checklist.total} done</h2>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={checklist.total} aria-valuenow={checklist.doneCount} aria-label="Setup progress" className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
        <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <ul className="mt-3 grid gap-1 sm:grid-cols-2">
        {checklist.steps.map((s) => (
          <li key={s.id} className="flex min-h-11 items-center gap-2 text-sm">
            <span aria-hidden className={s.done ? "text-primary" : "text-muted-foreground"}>{s.done ? "✓" : "○"}</span>
            {s.done ? <span className="text-muted-foreground line-through">{s.label}</span> : <Link className="font-medium underline-offset-4 hover:underline" href={s.href}>{s.label}</Link>}
            {s.done && <span className="sr-only"> (done)</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
