import type { MembershipRole } from "@prisma/client";
import { CalendarDays, CreditCard, Globe, Home, Inbox, type LucideIcon, Menu, Share2, Ticket, Building2, Users } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { type NavItem, navItemsFor } from "./nav-items";

const ICONS: Record<NavItem["icon"], LucideIcon> = {
  today: Home, calendar: CalendarDays, reservations: Ticket, properties: Building2, site: Globe, inbox: Inbox, share: Share2, team: Users, billing: CreditCard,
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
        "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium",
        compact && "flex-col justify-center gap-0.5 px-1 text-xs",
        current ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="size-5" aria-hidden />
      <span>{item.label}</span>
    </Link>
  );
}

/** Sidebar on desktop, a bottom tab bar on phones. Pass the pathname in; the shell holds no state. */
export function AdminShell({ orgName, role, pathname, children }: { orgName: string; role: MembershipRole; pathname: string; children: React.ReactNode }) {
  const items = navItemsFor(role);
  const quick = items.filter((i) => i.mobile);
  const more = items.filter((i) => !i.mobile);
  return (
    <div className="admin-theme min-h-screen lg:flex">
      <aside className="hidden w-60 shrink-0 border-r border-border bg-card p-4 lg:block">
        <p className="mb-4 truncate px-3 text-sm font-semibold">{orgName}</p>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {items.map((i) => <NavLink key={i.href} item={i} pathname={pathname} />)}
        </nav>
      </aside>
      <div className="min-w-0 flex-1 pb-20 lg:pb-0">
        <p className="border-b border-border bg-card px-4 py-3 text-sm font-semibold lg:hidden">{orgName}</p>
        <main className="mx-auto max-w-6xl p-4 sm:p-6">{children}</main>
      </div>
      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-border bg-card lg:hidden">
        {quick.map((i) => <NavLink key={i.href} item={i} pathname={pathname} compact />)}
        {more.length > 0 && (
          <details className="relative">
            <summary className="flex min-h-14 cursor-pointer list-none flex-col items-center justify-center gap-0.5 text-xs font-medium text-muted-foreground">
              <Menu className="size-5" aria-hidden />
              <span>More</span>
            </summary>
            <div className="absolute bottom-full right-0 mb-2 flex w-56 flex-col gap-1 rounded-xl border border-border bg-card p-2 shadow-lg">
              {more.map((i) => <NavLink key={i.href} item={i} pathname={pathname} />)}
            </div>
          </details>
        )}
      </nav>
    </div>
  );
}
