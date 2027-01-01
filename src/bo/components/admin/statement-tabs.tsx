"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type StatementTab = { id: string; label: string; content: ReactNode };

/** Switches between the parts of a screen. Printing shows all of them. */
export function StatementTabs({ tabs, label = "Parts of the statement" }: { tabs: StatementTab[]; label?: string }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const current = tabs.some((t) => t.id === active) ? active : tabs[0]?.id;

  function move(event: KeyboardEvent, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + tabs.length) % tabs.length;
    setActive(tabs[next].id);
    buttons.current[next]?.focus();
  }

  return (
    <>
      <div role="tablist" aria-label={label} className="flex gap-2 border-b border-border px-4 print:hidden">
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`statement-tab-${tab.id}`}
            aria-controls={`statement-panel-${tab.id}`}
            aria-selected={tab.id === current}
            tabIndex={tab.id === current ? 0 : -1}
            onClick={() => setActive(tab.id)}
            onKeyDown={(e) => move(e, i)}
            className={cn(
              "-mb-px min-h-12 flex-1 border-b-2 px-2 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset sm:flex-none",
              tab.id === current ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`statement-panel-${tab.id}`}
          aria-labelledby={`statement-tab-${tab.id}`}
          className={cn(tab.id !== current && "hidden print:block")}
        >
          {tab.content}
        </div>
      ))}
    </>
  );
}
