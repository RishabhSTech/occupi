import { cn } from "@/lib/utils";

const TONES = {
  neutral: "bg-secondary text-secondary-foreground",
  success: "bg-[#d5ecdf] text-[#0a4a34]",
  warning: "bg-[#fdecb8] text-[#6b4700]",
  danger: "bg-[#fbdcd8] text-[#8c1d16]",
  info: "bg-[#dce7fa] text-[#1b3f7d]",
} as const;

export function Badge({ tone = "neutral", className, ...props }: React.ComponentProps<"span"> & { tone?: keyof typeof TONES }) {
  return <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold capitalize", TONES[tone], className)} {...props} />;
}
