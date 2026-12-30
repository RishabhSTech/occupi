"use client";

import type { MembershipRole } from "@prisma/client";
import { CalendarDays, CreditCard, Globe, Home, Inbox, type LucideIcon, Menu, Share2, ShieldCheck, Ticket, Building2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { OccupiMark, Wordmark } from "@/components/site/occupi-mark";
import { cn } from "@/lib/utils";
import { type NavItem, navItemsFor } from "./nav-items";

const ICONS: Record<NavItem["icon"], LucideIcon> = {
  today: Home, calendar: CalendarDays, reservations: Ticket, properties: Building2, site: Globe, inbox: Inbox, share: Share2, billing: CreditCard,
};

const isCurrent = (href: string, pathname: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));

function NavLink({ item, pathname, compact }: { item: NavItem; pathname: string; compact?: boolean }) {
  const Icon = ICONS[item.icon];
  const current = isCurrent(item.href, pathname);
  return (
    <Link
      href={item.href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-full px-4 text-[0.9375rem] font-medium",
        compact && "min-h-15 flex-col justify-center gap-1 rounded-none px-1 text-xs",
        current
          ? compact ? "font-bold text-primary shadow-[inset_0_3px_0_var(--primary)]" : "rounded-full bg-tint font-bold text-primary"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      <span>{item.label}</span>
    </Link>
  );
}

const EXTRA = "flex min-h-11 items-center gap-3 rounded-full px-4 text-[0.9375rem] font-medium text-muted-foreground hover:bg-muted hover:text-foreground";

/** Account actions, shown under the menu on desktop and inside "More" on phones. */
function Account({ platformAdmin }: { platformAdmin?: boolean }) {
  return (
    <div className="mt-2 flex flex-col gap-1 border-t border-border pt-2">
      {platformAdmin && (
        <a href="/platform" className={EXTRA}>
          <ShieldCheck className="size-5 shrink-0" aria-hidden />
          Platform admin
        </a>
      )}
      <SignOutButton className={cn(EXTRA, "w-full !gap-1 text-left")} />
    </div>
  );
}

/** Sidebar on desktop, a bottom tab bar on phones. `pathname` is the server's; in the browser the live path wins. */
export function AdminShell({ orgName, role, pathname: initialPath, platformAdmin, children }: { orgName: string; role: MembershipRole; pathname: string; platformAdmin?: boolean; children: React.ReactNode }) {
  // Layouts are not re-rendered on client navigation, so the server path goes stale.
  const pathname = usePathname() ?? initialPath;
  const items = navItemsFor(role);
  const quick = items.filter((i) => i.mobile);
  const more = items.filter((i) => !i.mobile);
  return (
    <div className="oc-theme min-h-screen !bg-muted lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-border bg-white p-4 lg:block">
        <div className="sticky top-4">
          <div className="px-2">
            <Wordmark />
          </div>
          <p className="mt-5 mb-3 truncate rounded-2xl bg-muted px-4 py-2.5 font-bold">{orgName}</p>
          <nav aria-label="Main" className="flex flex-col gap-1">
            {items.map((i) => <NavLink key={i.href} item={i} pathname={pathname} />)}
          </nav>
          <Account platformAdmin={platformAdmin} />
        </div>
      </aside>
      <div className="min-w-0 flex-1 pb-20 lg:pb-0">
        <p className="flex items-center gap-2.5 border-b border-border bg-white px-4 py-3 font-semibold lg:hidden">
          <OccupiMark className="size-7" />
          <span className="truncate">{orgName}</span>
        </p>
        <main className="mx-auto max-w-6xl p-4 sm:p-8">{children}</main>
      </div>
      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t border-border bg-white lg:hidden">
        {quick.map((i) => <NavLink key={i.href} item={i} pathname={pathname} compact />)}
        {/* Keyed by path so the menu closes after a link is followed. */}
        <details key={pathname} className="relative">
          <summary className="flex min-h-15 cursor-pointer list-none flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground [&::-webkit-details-marker]:hidden">
            <Menu className="size-5" aria-hidden />
            <span>More</span>
          </summary>
          <div className="absolute right-2 bottom-full mb-2 flex w-60 flex-col gap-1 rounded-2xl border border-border bg-white p-2 shadow-xl">
            {more.map((i) => <NavLink key={i.href} item={i} pathname={pathname} />)}
            <Account platformAdmin={platformAdmin} />
          </div>
        </details>
      </nav>
    </div>
  );
}
