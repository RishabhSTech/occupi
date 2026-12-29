"use client";

import { ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Wordmark } from "@/components/site/occupi-mark";
import { FEATURES } from "@/lib/marketing/features";
import { cn } from "@/lib/utils";
import { MAIN_NAV } from "./nav";

const ITEM = "flex h-11 items-center gap-1 rounded-full px-4 text-[0.9375rem] font-semibold hover:bg-muted";

export function MarketingHeader() {
  const pathname = usePathname() ?? "/";
  // Menus belong to the page they were opened on, so following a link closes them.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [productOn, setProductOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const product = productOn === pathname;
  const current = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-white/95 backdrop-blur">
      <div className="wrap flex h-[4.75rem] items-center justify-between gap-4">
        <Link href="/" aria-label="Occupi home">
          <Wordmark />
        </Link>
        <nav aria-label="Site" className="hidden items-center gap-1 lg:flex">
          <div className="relative" onMouseEnter={() => setProductOn(pathname)} onMouseLeave={() => setProductOn(null)} onKeyDown={(e) => e.key === "Escape" && setProductOn(null)}>
            <button type="button" aria-expanded={product} aria-controls="product-menu" onClick={() => setProductOn(product ? null : pathname)} className={cn(ITEM, current("/features") && "text-direct")}>
              Product <ChevronDown aria-hidden className={cn("size-4 transition-transform", product && "rotate-180")} />
            </button>
            {product && (
              <div id="product-menu" className="absolute top-full left-1/2 w-[36rem] -translate-x-1/2 pt-3">
                <ul className="lift grid grid-cols-2 gap-1 rounded-3xl border border-border bg-white p-3">
                  {[...FEATURES.map((f) => ({ href: `/features/${f.slug}`, name: f.name, summary: f.summary, Icon: f.icon })), { href: "/features", name: "All features", summary: "Everything Occupi does, on one page.", Icon: ChevronDown }].map((f) => (
                    <li key={f.href}>
                      <Link href={f.href} onClick={() => setProductOn(null)} className="flex h-full gap-3 rounded-2xl p-3 hover:bg-tint">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-tint text-direct"><f.Icon aria-hidden className={cn("size-5", f.href === "/features" && "-rotate-90")} /></span>
                        <span><span className="block text-sm font-bold">{f.name}</span><span className="block text-xs leading-snug text-muted-foreground">{f.summary}</span></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {MAIN_NAV.filter((item) => item.href !== "/features").map((item) => (
            <Link key={item.href} href={item.href} aria-current={current(item.href) ? "page" : undefined} className={cn(ITEM, current(item.href) && "text-direct")}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/signin" className="btn btn-secondary hidden sm:inline-flex">
            Sign in
          </Link>
          <Link href="/signin?new=1" className="btn btn-cta">
            Get started
          </Link>
          <button type="button" className="btn btn-secondary w-11 !px-0 lg:hidden" aria-expanded={open} aria-controls="site-menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpenOn(open ? null : pathname)}>
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="site-menu" aria-label="Menu" className="max-h-[calc(100dvh-4.75rem)] overflow-y-auto border-t border-border bg-white lg:hidden">
          <ul className="wrap py-3">
            {[...MAIN_NAV, { href: "/signin", label: "Sign in" }].map((item) => (
              <li key={item.href}>
                <Link href={item.href} onClick={() => setOpenOn(null)} className="flex min-h-12 items-center text-lg font-bold">
                  {item.label}
                </Link>
                {item.href === "/features" && (
                  <ul className="mb-2 grid gap-1">
                    {FEATURES.map((f) => (
                      <li key={f.slug}>
                        <Link href={`/features/${f.slug}`} onClick={() => setOpenOn(null)} className="flex min-h-11 items-center gap-3 text-muted-foreground"><f.icon aria-hidden className="size-4 text-direct" />{f.name}</Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
