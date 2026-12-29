/** A share of a whole, drawn as a ring with its figure in the middle. The caller supplies the label. */
export function Ring({ used, limit, className = "size-28" }: { used: number; limit: number; className?: string }) {
  const share = limit > 0 ? Math.min(1, used / limit) : 0;
  return (
    <span className={`relative grid place-items-center ${className}`}>
      <svg viewBox="0 0 36 36" className="size-full -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r="15.9155" fill="none" strokeWidth="3.4" className="stroke-mist" />
        {share > 0 && <circle cx="18" cy="18" r="15.9155" fill="none" strokeWidth="3.4" strokeLinecap="round" strokeDasharray={`${Math.max(1, share * 100)} 100`} className={share >= 1 ? "stroke-marigold" : "stroke-direct"} />}
      </svg>
      <span className="absolute font-heading text-xl font-bold tabular-nums">{used.toLocaleString("en-IN")}</span>
    </span>
  );
}
