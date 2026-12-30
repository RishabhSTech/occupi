"use client";

import { Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RoleName } from "@/bo/lib/types";
import { visibleNavFor } from "@/bo/lib/admin/nav";

const OPEN_EVENT = "occupi:show-me-around";

/** Replays the walk from anywhere. */
export function ShowMeAroundButton({ className, label = "Show me around" }: { className?: string; label?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>
      <Sparkles className="size-4 shrink-0" aria-hidden />
      {label}
    </button>
  );
}

type Step = { title: string; text: string; target?: string };

const ORDER: { target: string; title: string }[] = [
  { target: "/admin/properties", title: "Start by adding your home" },
  { target: "/admin/pricing", title: "Set your prices" },
  { target: "/admin/integrations", title: "Connect Airbnb and the others" },
  { target: "/admin/calendar", title: "Watch your calendar" },
  { target: "/admin/reservations", title: "Add and manage bookings" },
  { target: "/admin/finance/expenses", title: "Log what you spend" },
  { target: "/admin", title: "Come here every morning" },
];

/** A first-visit walk through the menu, in the order a new host should do things. Remembered per person on this device. */
export function GuidedTour({ storageKey, role }: { storageKey: string; role: RoleName }) {
  const items = visibleNavFor(role);
  const [index, setIndex] = useState<number | null>(null);
  const [box, setBox] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const dialog = useRef<HTMLDivElement>(null);

  const steps: Step[] = [
    { title: "Welcome to Occupi", text: "A one-minute walk through your screens, in the order you will need them." },
    ...ORDER.flatMap(({ target, title }) => {
      const item = items.find((i) => i.href === target);
      return item ? [{ title, text: item.help, target }] : [];
    }),
    { title: "You are ready", text: "Open How to use whenever you are unsure. You can also load test data there and practise first." },
  ];
  const step = index === null ? null : steps[Math.min(index, steps.length - 1)];

  const close = useCallback(() => {
    setIndex(null);
    try {
      window.localStorage.setItem(storageKey, "seen");
    } catch {
      // Private windows may refuse storage; the walk then shows again next time.
    }
  }, [storageKey]);

  useEffect(() => {
    const open = () => setIndex(0);
    window.addEventListener(OPEN_EVENT, open);
    let first: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!window.localStorage.getItem(storageKey)) first = setTimeout(open, 400);
    } catch {
      // See above.
    }
    return () => {
      window.removeEventListener(OPEN_EVENT, open);
      if (first) clearTimeout(first);
    };
  }, [storageKey]);

  useLayoutEffect(() => {
    if (index === null) return;
    const measure = () => {
      const el = step?.target ? document.querySelector(`[data-tour="${step.target}"]`) : null;
      const r = el?.getBoundingClientRect();
      setBox(r && r.width > 0 ? { top: r.top, left: r.left, width: r.width, height: r.height } : null);
    };
    measure();
    dialog.current?.focus();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [index, step?.target]);

  useEffect(() => {
    if (index === null) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [index, close]);

  if (index === null || !step) return null;
  const last = index >= steps.length - 1;
  return (
    <div className="fixed inset-0 z-50">
      {box ? (
        // The highlighted menu item stays bright; its own shadow darkens everything else.
        <div aria-hidden className="pointer-events-none fixed rounded-md outline-2 outline-marigold outline-solid" style={{ ...box, boxShadow: "0 0 0 9999px rgb(12 16 28 / 0.62)" }} />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-[rgb(12_16_28_/_0.62)]" />
      )}
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        tabIndex={-1}
        className="fixed w-[min(22rem,calc(100vw-2rem))] rounded-lg bg-white p-4 text-foreground shadow-2xl outline-none"
        style={box ? { top: Math.max(16, Math.min(box.top - 8, window.innerHeight - 240)), left: box.left + box.width + 16 } : { top: "50%", left: "50%", transform: "translate(-50%, -50%)" }}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="tour-title" className="text-base">{step.title}</h2>
          <button type="button" onClick={close} aria-label="Close the walk" className="text-muted-foreground hover:text-foreground"><X className="size-4" aria-hidden /></button>
        </div>
        <p className="mt-1.5 text-muted-foreground">{step.text}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground tabular-nums">{index + 1} of {steps.length}</span>
          <span className="flex gap-2">
            {index > 0 && <button type="button" className="h-8 rounded-md border border-border px-3 text-sm font-semibold" onClick={() => setIndex(index - 1)}>Back</button>}
            <button type="button" className="h-8 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground" onClick={() => (last ? close() : setIndex(index + 1))}>{last ? "Start" : "Next"}</button>
          </span>
        </div>
      </div>
    </div>
  );
}
