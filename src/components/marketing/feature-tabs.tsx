"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type FeatureTab = { id: string; label: string; title: string; chips: string[]; points: string[]; href: string; screen: React.ReactNode };

export function FeatureTabs({ tabs }: { tabs: FeatureTab[] }) {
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
    <div className="mt-8">
      <div role="tablist" aria-label="Features" onKeyDown={onKey} className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto p-1">
        {tabs.map((t, i) => (
          <button key={t.id} ref={(el) => { refs.current[i] = el; }} type="button" role="tab" id={`tab-${t.id}`} aria-selected={i === active} aria-controls={`panel-${t.id}`} tabIndex={i === active ? 0 : -1} onClick={() => setActive(i)}
            className={cn("min-h-11 rounded-full px-5 text-sm font-semibold whitespace-nowrap transition-colors", i === active ? "bg-white text-ink" : "text-white/65 hover:text-white")}>
            {t.label}
          </button>
        ))}
      </div>
      <div key={tab.id} role="tabpanel" id={`panel-${tab.id}`} aria-labelledby={`tab-${tab.id}`} className="pop-in mt-10 grid items-center gap-10 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <h3 className="text-2xl sm:text-3xl">{tab.title}</h3>
          <ul className="mt-4 flex flex-wrap gap-2">
            {tab.chips.map((c) => <li key={c} className="rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-sm font-medium">{c}</li>)}
          </ul>
          <ul className="mt-5 flex flex-col gap-3 text-white/75">
            {tab.points.map((p) => <li key={p} className="flex gap-3"><ArrowRight aria-hidden className="mt-1 size-4 shrink-0" />{p}</li>)}
          </ul>
          <Link href={tab.href} className="btn btn-lg mt-7 border-white/20 bg-white/10 text-white hover:bg-white/20">Learn more <ArrowRight aria-hidden className="size-4" /></Link>
        </div>
        <div className="min-w-0 text-ink">{tab.screen}</div>
      </div>
    </div>
  );
}
