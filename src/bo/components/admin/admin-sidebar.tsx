"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { RoleName } from "@/bo/lib/types";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ShowMeAroundButton } from "@/bo/components/admin/guided-tour";
import { LogoStacked } from "@/bo/components/brand/logo";
import { isActivePath, visibleNavFor } from "@/bo/lib/admin/nav";
import { cn } from "@/lib/utils";

/** Groups keep a thirteen-item nav scannable instead of one long list. */
const GROUPS: { label: string | null; hrefs: string[] }[] = [
  { label: null, hrefs: ["/admin"] },
  { label: "Bookings", hrefs: ["/admin/calendar", "/admin/reservations", "/admin/guests", "/admin/messages"] },
  { label: "Inventory", hrefs: ["/admin/properties", "/admin/pricing", "/admin/integrations", "/admin/site", "/admin/reviews"] },
  { label: "Money", hrefs: ["/admin/finance", "/admin/finance/expenses", "/admin/finance/extra-income", "/admin/stakeholders"] },
  { label: "Running it", hrefs: ["/admin/operations", "/admin/analytics", "/admin/users", "/admin/share", "/admin/billing", "/admin/settings", "/admin/help"] },
];

const ROLE_WORDS: Partial<Record<RoleName, string>> = { SUPER_ADMIN: "Owner", MANAGER: "Manager", OPERATIONS: "Staff", CLEANER: "Cleaner" };

export function AdminSidebar({
  role,
  userName,
  scoped,
  orgName,
  siteUrl,
  platformAdmin,
}: {
  role: RoleName;
  userName: string;
  scoped: boolean;
  orgName: string;
  siteUrl: string;
  platformAdmin: boolean;
}) {
  const pathname = usePathname();
  const nav = visibleNavFor(role, scoped);
  const byHref = new Map(nav.map((item) => [item.href, item]));

  return (
    <aside className="sticky top-0 hidden h-svh w-56 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
      <div className="px-4 py-4">
        <Link href={scoped ? "/admin/reservations" : "/admin"}>
          <LogoStacked name={orgName} />
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 pb-4">
        {GROUPS.map((group) => {
          const items = group.hrefs
            .map((href) => byHref.get(href))
            .filter((item): item is NonNullable<typeof item> => Boolean(item));
          if (items.length === 0) return null;

          return (
            <div key={group.label ?? "root"} className="mb-4 last:mb-0">
              {group.label && (
                <p className="px-2.5 pb-1.5 text-[0.625rem] font-semibold tracking-[0.14em] text-sidebar-foreground/35 uppercase">
                  {group.label}
                </p>
              )}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active = isActivePath(pathname, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        data-tour={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[0.8125rem] font-medium transition-colors",
                          active
                            ? "bg-sidebar-accent text-sidebar-accent-foreground"
                            : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                        )}
                      >
                        {active && (
                          <span
                            aria-hidden
                            className="absolute inset-y-1.5 -left-2.5 w-0.5 rounded-full bg-sidebar-primary"
                          />
                        )}
                        <item.icon className="size-4 shrink-0" />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-2.5">
        <ShowMeAroundButton className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[0.8125rem] font-medium text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground" />
        <a href={siteUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[0.8125rem] font-medium text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground">
          <ExternalLink className="size-4 shrink-0" />
          View your website
        </a>
        {platformAdmin && (
          <a href="/platform" className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[0.8125rem] font-medium text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground">
            <ShieldCheck className="size-4 shrink-0" />
            Platform admin
          </a>
        )}
        <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sidebar-accent text-[0.625rem] font-semibold text-sidebar-accent-foreground">
            {userName
              .split(" ")
              .map((n) => n[0])
              .slice(0, 2)
              .join("")}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.8125rem] font-medium text-sidebar-foreground">
              {userName}
            </span>
            <span className="block text-[0.625rem] capitalize text-sidebar-foreground/45">
              {ROLE_WORDS[role] ?? role.toLowerCase()}
            </span>
          </span>
          <SignOutButton label="" className="text-sidebar-foreground/45 transition-colors hover:text-sidebar-foreground [&_svg]:!mr-0 [&_svg]:!size-3.5" />
        </div>
      </div>
    </aside>
  );
}
