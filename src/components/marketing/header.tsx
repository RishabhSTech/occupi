import Link from "next/link";
import { PRIMARY_CTA } from "./cta";
import { FEATURE_LINKS } from "./links";

const NAV = [["/for/solo-hosts", "Solo hosts"], ["/for/managers", "Managers"], ["/pricing", "Pricing"], ["/help", "Help"]] as const;
const item = "flex min-h-11 items-center rounded-lg px-3 font-medium hover:bg-muted";

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="font-[family-name:var(--font-mk-heading)] text-2xl font-bold">Occupi</Link>
        <nav aria-label="Site" className="hidden items-center gap-1 text-sm lg:flex">
          <div className="group relative">
            <Link href="/features" className={item}>Features</Link>
            <ul className="invisible absolute left-0 top-full w-64 rounded-xl border border-border bg-card p-2 shadow-lg group-focus-within:visible group-hover:visible">
              {FEATURE_LINKS.map(([href, label]) => <li key={href}><Link href={href} className={item}>{label}</Link></li>)}
            </ul>
          </div>
          {NAV.map(([href, label]) => <Link key={href} href={href} className={item}>{label}</Link>)}
        </nav>
        <div className="flex items-center gap-1 text-sm">
          <Link href="/signin" className={item}>Sign in</Link>
          <Link href="/signin?new=1" className={`${PRIMARY_CTA} !h-11 !px-4 !text-sm`}>Get started</Link>
          <details className="lg:hidden">
            <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-lg px-3 font-medium">Menu</summary>
            <nav aria-label="Menu" className="absolute inset-x-0 top-16 max-h-[75vh] overflow-y-auto border-b border-border bg-card p-3 shadow-lg">
              <Link href="/features" className={item}>All features</Link>
              {FEATURE_LINKS.map(([href, label]) => <Link key={href} href={href} className={`${item} pl-6`}>{label}</Link>)}
              {NAV.map(([href, label]) => <Link key={href} href={href} className={item}>{label}</Link>)}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
