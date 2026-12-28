"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Wordmark } from "@/components/site/occupi-mark";
import { cn } from "@/lib/utils";
import { MAIN_NAV } from "./nav";

export function MarketingHeader() {
  const pathname = usePathname() ?? "/";
  // The menu belongs to the page it was opened on, so following a link closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const current = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur">
      <div className="wrap flex h-[4.5rem] items-center justify-between gap-4">
        <Link href="/" aria-label="Occupi home">
          <Wordmark />
        </Link>
        <nav aria-label="Site" className="hidden items-center gap-1 lg:flex">
          {MAIN_NAV.map((item) => (
            <Link key={item.href} href={item.href} aria-current={current(item.href) ? "page" : undefined} className={cn("rounded-lg px-3 py-2 text-[0.9375rem] font-medium hover:bg-muted", current(item.href) && "bg-mist text-primary")}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <Link href="/signin" className="hidden h-11 items-center px-3 text-[0.9375rem] font-semibold sm:inline-flex">
            Sign in
          </Link>
          <Link href="/signin" className="btn btn-cta">
            Start free
          </Link>
          <button type="button" className="btn btn-secondary w-11 !px-0 lg:hidden" aria-expanded={open} aria-controls="site-menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpenOn(open ? null : pathname)}>
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="site-menu" aria-label="Menu" className="border-t border-border bg-white lg:hidden">
          <ul className="wrap py-2">
            {[...MAIN_NAV, { href: "/signin", label: "Sign in" }].map((item) => (
              <li key={item.href}>
                <Link href={item.href} onClick={() => setOpenOn(null)} className="flex min-h-12 items-center text-lg font-semibold">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
