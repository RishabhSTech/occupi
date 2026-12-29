import { ArrowRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { OccupiMark } from "@/components/site/occupi-mark";
import { cn } from "@/lib/utils";

/* The shared pieces of Occupi's diagrams: the arms, the round icon nodes and the step strip. */

export type Node = { label: string; sub?: string; icon: LucideIcon; tone?: Tone };
export type Tone = "airbnb" | "booking" | "agoda" | "direct" | "sun" | "deep" | "soft";

export const TONE: Record<Tone, string> = {
  airbnb: "bg-airbnb text-white",
  booking: "bg-booking text-white",
  agoda: "bg-agoda text-white",
  direct: "bg-direct text-white",
  sun: "bg-marigold text-ink",
  deep: "bg-deep text-white",
  soft: "bg-mist text-primary",
};

export function IconDisc({ icon: Icon, tone = "soft", size = "md" }: { icon: LucideIcon; tone?: Tone; size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "size-20" : size === "md" ? "size-14" : "size-11";
  const glyph = size === "lg" ? "size-9" : size === "md" ? "size-6" : "size-5";
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full", box, TONE[tone])}>
      <Icon className={glyph} strokeWidth={1.9} />
    </span>
  );
}

/**
 * Arms from n evenly spaced points on one edge to the middle of the other. Stretches to any box,
 * so it lines up with a neighbouring grid of n equal cells.
 */
export function Arms({ count, from, className }: { count: number; from: "left" | "right" | "top" | "bottom"; className?: string }) {
  const paths = Array.from({ length: count }, (_, i) => {
    const at = ((i + 0.5) / count) * 100;
    if (from === "left") return `M0 ${at} C55 ${at} 45 50 100 50`;
    if (from === "right") return `M100 ${at} C45 ${at} 55 50 0 50`;
    if (from === "top") return `M${at} 0 C${at} 60 50 40 50 100`;
    return `M${at} 100 C${at} 40 50 60 50 0`;
  });
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={cn("block overflow-visible", className)} aria-hidden>
      {paths.map((d) => (
        <g key={d} fill="none" strokeLinecap="round">
          <path d={d} stroke="var(--color-direct)" strokeWidth="9" vectorEffect="non-scaling-stroke" />
          <path d={d} stroke="#fff" strokeWidth="3" strokeDasharray="0.1 13" vectorEffect="non-scaling-stroke" className="arm-flow" />
        </g>
      ))}
    </svg>
  );
}

function HubNode({ node, stacked }: { node: Node; stacked?: boolean }) {
  return (
    <div className={cn("flex items-center", stacked ? "flex-col gap-2 text-center" : "w-full gap-3 rounded-2xl border border-border bg-white p-2.5 pr-4")}>
      <IconDisc icon={node.icon} tone={node.tone} size="sm" />
      <span className={cn("leading-tight font-semibold", stacked ? "text-[0.8125rem]" : "text-[0.9375rem]")}>{node.label}</span>
    </div>
  );
}

/** What goes in on one side, Occupi in the middle, what comes out on the other. */
export function Hub({ inputs, outputs, label }: { inputs: Node[]; outputs: Node[]; label: string }) {
  const core = (
    <div className="relative z-10 grid place-items-center">
      <span aria-hidden className="absolute size-44 rounded-full bg-sky/50 lg:size-56" />
      <span className="relative grid size-32 place-items-center rounded-full bg-white shadow-[0_24px_50px_-20px_rgba(10,31,85,0.45)] lg:size-40">
        <OccupiMark className="size-20 lg:size-24" />
      </span>
    </div>
  );
  return (
    <figure aria-label={label}>
      <div className="hidden h-[23rem] grid-cols-[13.5rem_1fr_auto_1fr_13.5rem] items-stretch lg:grid">
        <ul aria-label="Comes in" className="grid grid-rows-4">
          {inputs.map((n) => <li key={n.label} className="flex items-center"><HubNode node={n} /></li>)}
        </ul>
        <Arms count={inputs.length} from="left" className="h-full w-full" />
        <div className="grid place-items-center px-1">{core}</div>
        <Arms count={outputs.length} from="right" className="h-full w-full" />
        <ul aria-label="Comes out" className="grid grid-rows-4">
          {outputs.map((n) => <li key={n.label} className="flex items-center"><HubNode node={n} /></li>)}
        </ul>
      </div>
      <div className="lg:hidden">
        <ul aria-label="Comes in" className="grid grid-cols-4 gap-1">
          {inputs.map((n) => <li key={n.label}><HubNode node={n} stacked /></li>)}
        </ul>
        <Arms count={inputs.length} from="top" className="mt-1 h-16 w-full" />
        <div className="grid h-32 place-items-center">{core}</div>
        <Arms count={outputs.length} from="bottom" className="h-16 w-full" />
        <ul aria-label="Comes out" className="mt-1 grid grid-cols-4 gap-1">
          {outputs.map((n) => <li key={n.label}><HubNode node={n} stacked /></li>)}
        </ul>
      </div>
    </figure>
  );
}

/** A left-to-right process: round nodes joined by arrows. Stacks on a phone. */
export function FlowStrip({ nodes, label, className }: { nodes: Node[]; label: string; className?: string }) {
  return (
    <ol aria-label={label} className={cn("flex flex-col gap-2 md:flex-row md:items-start md:gap-0", className)}>
      {nodes.map((n, i) => (
        <li key={n.label} className="contents">
          <span className="flex items-center gap-4 md:flex-1 md:flex-col md:gap-3 md:text-center">
            <IconDisc icon={n.icon} tone={n.tone} size="lg" />
            <span>
              <span className="block font-heading text-lg leading-tight font-semibold">{n.label}</span>
              {n.sub && <span className="mt-1 block text-sm text-muted-foreground">{n.sub}</span>}
            </span>
          </span>
          {i < nodes.length - 1 && (
            <span aria-hidden className="ml-8 flex h-6 items-center md:mt-7 md:ml-0">
              <ArrowRight className="size-6 rotate-90 text-primary/60 md:rotate-0" />
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

export function SectionHead({ title, children, id, className }: { title: string; children?: ReactNode; id?: string; className?: string }) {
  return (
    <div className={cn("mx-auto max-w-2xl text-center", className)}>
      <h2 id={id} className="text-3xl sm:text-[2.75rem]">{title}</h2>
      {children && <p className="mt-3 text-lg text-muted-foreground">{children}</p>}
    </div>
  );
}
