import Link from "next/link";
import { PRIMARY_CTA } from "./cta";

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="text-lg font-semibold">Occupi</Link>
        <nav aria-label="Site" className="flex items-center gap-2 text-sm">
          <Link href="/pricing" className="hidden h-11 items-center px-3 font-medium sm:inline-flex">Pricing</Link>
          <Link href="/signin" className="inline-flex h-11 items-center px-3 font-medium">Sign in</Link>
          <Link href="/signin" className={`${PRIMARY_CTA} !h-11 !px-4 !text-sm`}>Start free</Link>
        </nav>
      </div>
    </header>
  );
}
