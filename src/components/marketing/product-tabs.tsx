"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type ProductTab = { id: string; label: string; title: string; body: string; href: string; more: string; screen: React.ReactNode };

export function ProductTabs({ tabs }: { tabs: ProductTab[] }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const tab = tabs[active];
  function onKey(e: React.KeyboardEvent) {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    const next = (active + delta + tabs.length) % tabs.length;
    setActive(next);
    refs.current[next]?.focus();
  }
  return (
    <div>
      <div role="tablist" aria-label="Screens" onKeyDown={onKey} className="flex gap-1 overflow-x-auto border-b border-border no-scrollbar">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={i === active}
            aria-controls={`panel-${t.id}`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            className={cn("-mb-px min-h-12 border-b-[3px] px-4 text-base font-semibold whitespace-nowrap", i === active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab.id}`} aria-labelledby={`tab-${tab.id}`} className="grid gap-8 pt-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div>
          <h3 className="text-2xl">{tab.title}</h3>
          <p className="mt-3 text-muted-foreground">{tab.body}</p>
          <Link href={tab.href} className="link mt-4 inline-block">{tab.more}</Link>
        </div>
        <div className="min-w-0">{tab.screen}</div>
      </div>
    </div>
  );
}
