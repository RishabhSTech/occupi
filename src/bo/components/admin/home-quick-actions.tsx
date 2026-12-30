"use client";

import { CalendarPlus, Receipt, Wrench } from "lucide-react";
import { Button } from "@/bo/components/ui/button";
import { useQuickAdd } from "@/bo/components/admin/quick-add";

/**
 * The three things people come to the back office to do, one tap away. On a desk they sit beside
 * the greeting with booking as the one filled button; on a phone they are thumb-sized tiles.
 */
export function HomeQuickActions({ layout }: { layout: "bar" | "tiles" }) {
  const { can, openBooking, openExpense, openMaintenance } = useQuickAdd();
  const actions = [
    can.booking && { key: "booking", label: "Add a booking", icon: CalendarPlus, run: () => openBooking({}) },
    can.expense && { key: "expense", label: "Add an expense", icon: Receipt, run: () => openExpense({}) },
    can.maintenance && { key: "repair", label: "Report a repair", icon: Wrench, run: () => openMaintenance({}) },
  ].filter(Boolean) as { key: string; label: string; icon: typeof Receipt; run: () => void }[];

  if (actions.length === 0) return null;
  if (layout === "bar") {
    return (
      <div className="hidden flex-wrap gap-2 sm:flex">
        {actions.map((a, i) => (
          <Button key={a.key} type="button" variant={i === 0 ? "default" : "outline"} onClick={a.run}>
            <a.icon />
            {a.label}
          </Button>
        ))}
      </div>
    );
  }
  return (
    <div className="mt-4 grid grid-cols-3 gap-2 sm:hidden">
      {actions.map((a, i) => (
        <button
          key={a.key}
          type="button"
          onClick={a.run}
          className="soft-card flex flex-col items-center gap-2 px-2 py-4 text-center transition-transform active:scale-[0.97]"
        >
          <span className={`grid size-12 place-items-center rounded-2xl ${i === 0 ? "bg-primary text-primary-foreground" : "bg-accent text-primary"}`}>
            <a.icon className="size-6" />
          </span>
          <span className="text-sm leading-tight font-medium text-foreground">{a.label}</span>
        </button>
      ))}
    </div>
  );
}
