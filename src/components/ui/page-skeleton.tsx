/** Shown the moment a menu item is clicked, while the page's figures are read. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex animate-pulse flex-col gap-4 motion-reduce:animate-none">
      <div className="h-8 w-48 rounded-md bg-[#e2e5eb]" />
      <div className="h-20 rounded-lg border border-border bg-card" />
      <div className="panel divide-y divide-border">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex h-11 items-center gap-4 px-4">
            <div className="h-3 w-1/4 rounded bg-[#e8eaef]" />
            <div className="h-3 w-1/3 rounded bg-[#eef0f4]" />
          </div>
        ))}
      </div>
    </div>
  );
}
