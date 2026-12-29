import { Check, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { Checklist } from "@/lib/onboarding/checklist";

export function SetupChecklist({ checklist }: { checklist: Checklist }) {
  if (checklist.doneCount >= checklist.total) return null;
  return (
    <section aria-label="Setup checklist" className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-deep px-5 py-4 text-white">
        <h2 className="text-xl">Finish setting up: {checklist.doneCount} of {checklist.total} done</h2>
        <div role="progressbar" aria-valuemin={0} aria-valuemax={checklist.total} aria-valuenow={checklist.doneCount} aria-label="Setup progress" className="flex w-full gap-1 sm:w-64">
          {checklist.steps.map((s, i) => (
            <span key={s.id} aria-hidden className={`h-2.5 flex-1 rounded-full ${i < checklist.doneCount ? "bg-marigold" : "bg-white/20"}`} />
          ))}
        </div>
      </div>
      <ul className="grid sm:grid-cols-2">
        {checklist.steps.map((s) => (
          <li key={s.id} className="border-t border-border sm:odd:border-r">
            {s.done ? (
              <span className="flex min-h-13 items-center gap-3 px-5 text-muted-foreground">
                <span className="grid size-6 place-items-center rounded-full bg-primary text-white"><Check className="size-4" aria-hidden /></span>
                <span className="line-through">{s.label}</span>
                <span className="sr-only"> (done)</span>
              </span>
            ) : (
              <Link href={s.href} className="flex min-h-13 items-center gap-3 px-5 font-semibold hover:bg-muted">
                <span aria-hidden className="size-6 rounded-full border-2 border-input" />
                {s.label}
                <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
