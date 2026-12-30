import { OccupiMark } from "@/components/site/occupi-mark";
import { cn } from "@/lib/utils";

export function LogoStacked({ tone = "dark", name = "Occupi", className }: { tone?: "dark" | "light"; name?: string; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      <OccupiMark className="size-7 shrink-0" />
      <span className="min-w-0">
        <span className={cn("block truncate text-sm leading-tight font-semibold", tone === "light" ? "text-white" : "text-foreground")}>{name}</span>
        <span className="block text-[0.6875rem] leading-tight text-muted-foreground">on Occupi</span>
      </span>
    </span>
  );
}
