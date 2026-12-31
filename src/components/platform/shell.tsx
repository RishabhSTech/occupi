"use client";

import { ExternalLink, FlaskConical, Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GuidedTour, ShowMeAroundButton } from "@/bo/components/admin/guided-tour";
import { buttonVariants } from "@/bo/components/ui/button";
import { Toaster } from "@/bo/components/ui/sonner";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { OccupiMark } from "@/components/site/occupi-mark";
import { cn } from "@/lib/utils";
import { PLATFORM_NAV, PLATFORM_WALK } from "./nav";
import { SampleToggle } from "./sample-toggle";

const isHere = (path: string, href: string) => (href === "/platform" ? path === href : path === href || path.startsWith(`${href}/`));

export function PlatformShell({
  email,
  sample,
  mine,
  needCount,
  tourKey,
  at,
  children,
}: {
  /** Preview only: which menu item to light. */
  at?: string;
  email: string;
  sample: boolean;
  mine: { slug: string; name: string }[];
  needCount: number;
  tourKey?: string;
  children: React.ReactNode;
}) {
  const real = usePathname();
  const path = at ?? real;
  const quiet = "flex items-center gap-2 rounded-md px-2 py-2 text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground";
  return (
    <div className="admin-app flex min-h-svh">
      <aside className="glass-bar sticky top-0 hidden h-svh w-56 shrink-0 flex-col border-r border-sidebar-border lg:flex">
        <Link href="/platform" className="flex items-center gap-2 px-4 py-4">
          <OccupiMark className="size-8 shrink-0" />
          <span>
            <span className="block text-sm leading-tight font-semibold">Occupi</span>
            <span className="block text-xs leading-tight text-muted-foreground">Super admin</span>
          </span>
        </Link>
        <nav aria-label="Primary" className="flex-1 overflow-y-auto px-2">
          <ul className="space-y-1">
            {PLATFORM_NAV.map((item) => {
              const active = isHere(path, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    data-tour={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn("flex items-center gap-2 rounded-md px-2 py-2 text-sm font-medium", active ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm" : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50")}
                  >
                    <item.icon className="size-4 shrink-0" aria-hidden />
                    <span className="flex-1">{item.label}</span>
                    {item.href === "/platform" && needCount > 0 && <span className="rounded-full bg-primary px-2 text-xs font-semibold text-white">{needCount}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="border-t border-sidebar-border p-2">
          <ShowMeAroundButton className={cn(quiet, "w-full")} />
          {mine.map((o) => (
            <a key={o.slug} href={`/s/${o.slug}/admin`} className={quiet}>
              <ExternalLink className="size-4 shrink-0" aria-hidden />
              <span className="truncate">Open {o.name}</span>
            </a>
          ))}
          <div className="flex items-center gap-2 px-2 py-2">
            <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={email}>{email}</span>
            <SignOutButton label="" className="text-muted-foreground hover:text-foreground [&_svg]:!mr-0" />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
        <header className="glass-bar sticky top-0 z-30 border-b border-border pt-[env(safe-area-inset-top)]">
          <div className="flex h-14 items-center gap-2 px-4 sm:px-6">
            <Link href="/platform" className="shrink-0 lg:hidden" aria-label="Home">
              <OccupiMark className="size-8" />
            </Link>
            <form action="/platform/businesses" role="search" className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-card px-4 sm:max-w-sm">
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <input name="q" aria-label="Find a business" placeholder="Find a business" className="min-w-0 flex-1 !bg-transparent text-sm outline-none" />
            </form>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <SampleToggle on={sample} className="max-sm:hidden" />
              <a href="/start?new=1" className={cn(buttonVariants(), "max-sm:w-10 max-sm:px-0")}>
                <Plus aria-hidden />
                <span className="max-sm:sr-only">Add a business</span>
              </a>
            </div>
          </div>
        </header>
        {sample && (
          <p role="status" className="flex items-center gap-2 border-b border-[#e3a008]/60 bg-[#fdf3d3]/80 px-4 py-2 text-sm font-medium text-[#5c3d00] sm:px-6">
            <FlaskConical className="size-4 shrink-0" aria-hidden />
            <span className="flex-1">You are looking at made-up businesses. Nothing you press here is saved.</span>
            <SampleToggle on className="shrink-0 sm:hidden" />
          </p>
        )}
        <main className="flex-1">{children}</main>
      </div>

      <nav aria-label="Primary" className="glass-bar fixed inset-x-0 bottom-0 z-40 border-t border-border pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="grid h-16 grid-cols-6">
          {PLATFORM_NAV.map((item) => {
            const active = isHere(path, item.href);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("flex h-full flex-col items-center justify-center gap-1 text-xs font-medium", active ? "text-primary" : "text-muted-foreground")}>
                  <item.icon className="size-6" aria-hidden />
                  <span className="max-w-full truncate px-1">{item.short}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {tourKey && <GuidedTour storageKey={tourKey} walk={PLATFORM_WALK} />}
      <Toaster />
    </div>
  );
}
