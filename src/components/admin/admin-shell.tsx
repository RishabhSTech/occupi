"use client";

import type { MembershipRole } from "@prisma/client";
import { Building2, CalendarDays, CircleHelp, CreditCard, ExternalLink, Globe, Home, IndianRupee, Inbox, LoaderCircle, type LucideIcon, Menu, Share2, ShieldCheck, Tag, Ticket, Users } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { OccupiMark } from "@/components/site/occupi-mark";
import { cn } from "@/lib/utils";
import { GuidedTour, ShowMeAroundButton } from "./guided-tour";
import { type NavItem, navItemsFor } from "./nav-items";

const ICONS: Record<NavItem["icon"], LucideIcon> = {
  today: Home, calendar: CalendarDays, reservations: Ticket, guests: Users, properties: Building2, prices: Tag, site: Globe, inbox: Inbox, earnings: IndianRupee, share: Share2, billing: CreditCard,
};

/** Menu items that start a new group in the sidebar. */
const GROUP_STARTS = new Set(["/admin/properties", "/admin/earnings"]);

const isCurrent = (href: string, pathname: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));

/** The icon turns into a spinner while the clicked page is on its way. */
function NavIcon({ icon: Icon }: { icon: LucideIcon }) {
  const { pending } = useLinkStatus();
  return pending ? <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden /> : <Icon className="size-4 shrink-0" aria-hidden />;
}

function NavLink({ item, pathname, variant }: { item: NavItem; pathname: string; variant: "side" | "tab" | "menu" }) {
  const current = isCurrent(item.href, pathname);
  return (
    <Link
      href={item.href}
      data-tour={variant === "side" ? item.href : undefined}
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex items-center text-[0.8125rem] font-medium",
        variant === "side" && cn("h-8.5 gap-2.5 rounded-md px-2.5", current ? "bg-primary text-white" : "text-white/70 hover:bg-white/10 hover:text-white"),
        variant === "menu" && cn("min-h-11 gap-2.5 rounded-md px-3", current ? "bg-tint font-semibold text-primary" : "text-muted-foreground hover:bg-muted"),
        variant === "tab" && cn("min-h-15 flex-col justify-center gap-1 px-1 text-xs", current ? "font-semibold text-primary shadow-[inset_0_2px_0_var(--primary)]" : "text-muted-foreground"),
      )}
    >
      <NavIcon icon={ICONS[item.icon]} />
      <span>{item.label}</span>
    </Link>
  );
}

const SIDE_EXTRA = "flex h-8.5 w-full items-center gap-2.5 rounded-md px-2.5 text-[0.8125rem] font-medium text-white/70 hover:bg-white/10 hover:text-white [&_svg]:!mr-0";
const MENU_EXTRA = "flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 text-[0.8125rem] font-medium text-muted-foreground hover:bg-muted [&_svg]:!mr-0";

/** The public site and account actions: foot of the sidebar on desktop, inside "More" on phones. */
function Account({ siteUrl, platformAdmin, className }: { siteUrl?: string; platformAdmin?: boolean; className: string }) {
  return (
    <>
      <Link href="/admin/help" className={className}>
        <CircleHelp className="size-4 shrink-0" aria-hidden />
        How to use
      </Link>
      <ShowMeAroundButton className={cn(className, "text-left")} />
      {siteUrl && (
        <a href={siteUrl} target="_blank" rel="noreferrer" className={className}>
          <ExternalLink className="size-4 shrink-0" aria-hidden />
          View booking site
        </a>
      )}
      {platformAdmin && (
        <a href="/platform" className={className}>
          <ShieldCheck className="size-4 shrink-0" aria-hidden />
          Platform admin
        </a>
      )}
      <SignOutButton className={cn(className, "text-left")} />
    </>
  );
}

/** Sidebar on desktop, a bottom tab bar on phones. `pathname` is the server's; in the browser the live path wins. */
export function AdminShell({ orgName, siteUrl, tourKey, role, pathname: initialPath, platformAdmin, children }: { orgName: string; siteUrl?: string; tourKey?: string; role: MembershipRole; pathname: string; platformAdmin?: boolean; children: React.ReactNode }) {
  // Layouts are not re-rendered on client navigation, so the server path goes stale.
  const pathname = usePathname() ?? initialPath;
  const items = navItemsFor(role);
  const quick = items.filter((i) => i.mobile);
  const more = items.filter((i) => !i.mobile);
  return (
    <div className="oc-theme oc-app min-h-screen lg:flex">
      <aside className="on-deep hidden w-56 shrink-0 bg-deep text-white lg:block">
        <div className="sticky top-0 flex h-screen flex-col overflow-y-auto p-3">
          <div className="flex items-center gap-2 px-2.5 py-1.5">
            <OccupiMark className="size-6" />
            <span className="min-w-0 truncate text-sm font-semibold">{orgName}</span>
          </div>
          <nav aria-label="Main" className="mt-4 flex flex-col gap-0.5">
            {items.map((i) => (
              <div key={i.href} className={cn(GROUP_STARTS.has(i.href) && "mt-2 border-t !border-white/10 pt-2")}>
                <NavLink item={i} pathname={pathname} variant="side" />
              </div>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-0.5 border-t !border-white/10 pt-2">
            <Account siteUrl={siteUrl} platformAdmin={platformAdmin} className={SIDE_EXTRA} />
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1 pb-20 lg:pb-0">
        <p className="flex items-center gap-2 border-b border-border bg-white px-4 py-2.5 font-semibold lg:hidden">
          <OccupiMark className="size-6" />
          <span className="truncate">{orgName}</span>
        </p>
        <main className="p-4 sm:p-6">{children}</main>
      </div>
      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t border-border bg-white lg:hidden">
        {quick.map((i) => <NavLink key={i.href} item={i} pathname={pathname} variant="tab" />)}
        {/* Keyed by path so the menu closes after a link is followed. */}
        <details key={pathname} className="relative">
          <summary className="flex min-h-15 cursor-pointer list-none flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground [&::-webkit-details-marker]:hidden">
            <Menu className="size-4" aria-hidden />
            <span>More</span>
          </summary>
          <div className="absolute right-2 bottom-full mb-2 flex w-60 flex-col gap-0.5 rounded-lg border border-border bg-white p-1.5 shadow-xl">
            {more.map((i) => <NavLink key={i.href} item={i} pathname={pathname} variant="menu" />)}
            <div className="mt-1 flex flex-col gap-0.5 border-t border-border pt-1">
              <Account siteUrl={siteUrl} platformAdmin={platformAdmin} className={MENU_EXTRA} />
            </div>
          </div>
        </details>
      </nav>
      {tourKey && <GuidedTour storageKey={tourKey} items={items} />}
    </div>
  );
}
