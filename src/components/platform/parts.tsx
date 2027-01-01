import { Badge } from "@/components/ui/badge";
import { SETUP_STEPS, setupDone } from "@/lib/platform/insights";
import type { Business, PlanState } from "@/lib/platform/types";
import type { PayTarget } from "./actions";

const PLAN: Record<PlanState, { label: string; tone: "success" | "info" | "warning" | "danger" | "neutral" }> = {
  PAYING: { label: "Paying", tone: "success" },
  FREE_MONTH: { label: "Free month", tone: "info" },
  FREE_ENDED: { label: "Free month over", tone: "warning" },
  FREE_ACCESS: { label: "Free access", tone: "info" },
  GRACE: { label: "Payment due", tone: "warning" },
  LAPSED: { label: "Lapsed", tone: "danger" },
  NOT_PAYING: { label: "Not paying", tone: "neutral" },
};

export function PlanBadges({ b }: { b: Business }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      {b.suspended && <Badge tone="danger">Suspended</Badge>}
      <Badge tone={PLAN[b.plan].tone} className="normal-case">{PLAN[b.plan].label}</Badge>
      {b.founding && <Badge tone="warning">Founding</Badge>}
      {b.gstAddon && <Badge tone="info">GST add-on</Badge>}
    </span>
  );
}

/** Six small blocks, one per setup step. */
export function SetupBar({ b, className = "w-24" }: { b: Business; className?: string }) {
  const done = setupDone(b);
  return (
    <span role="img" aria-label={`${done} of ${SETUP_STEPS.length} setup steps done`} className={`flex items-center gap-1 ${className}`}>
      {SETUP_STEPS.map((s, i) => <span key={s.id} aria-hidden className={`h-2 flex-1 rounded-full ${i < done ? "bg-primary" : "bg-foreground/10"}`} />)}
    </span>
  );
}

export const payTarget = (b: Business): PayTarget => ({ id: b.id, name: b.name, founding: b.founding, homes: Math.max(b.live, b.paidProperties, 1), freeUntil: b.plan === "FREE_MONTH" ? b.paidUntil : null });
