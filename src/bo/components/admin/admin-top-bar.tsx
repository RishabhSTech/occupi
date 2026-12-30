"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, Plus, Search } from "lucide-react";
import type { RoleName } from "@/bo/lib/types";
import { OccupiMark } from "@/components/site/occupi-mark";
import { useQuickAdd } from "@/bo/components/admin/quick-add";
import { Button } from "@/bo/components/ui/button";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/bo/components/ui/popover";
import { CommandPalette } from "@/bo/components/admin/command-palette";
import { formatDateLong } from "@/bo/lib/format";

type NotificationItem = {
  id: string;
  title: string;
  body: string;
  severity: string;
  link: string | null;
  createdAt: string;
};

export function AdminTopBar({
  role,
  scoped,
  notifications,
  properties,
}: {
  role: RoleName;
  scoped: boolean;
  notifications: NotificationItem[];
  properties: { id: string; name: string; slug: string }[];
}) {
  const [commandOpen, setCommandOpen] = useState(false);
  const { openMenu, can } = useQuickAdd();
  const isCleaner = role === "CLEANER";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
       <div className="flex h-14 items-center gap-2 px-4 sm:gap-3 sm:px-6">
        <Link href={isCleaner ? "/admin/operations" : scoped ? "/admin/reservations" : "/admin"} className="shrink-0 lg:hidden" aria-label="Home">
          <OccupiMark className="size-8" />
        </Link>
        {!isCleaner && (
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm text-muted-foreground transition-colors hover:border-brand-mist sm:max-w-sm sm:rounded-lg lg:h-9"
          >
            <Search className="size-4 shrink-0" />
            <span className="flex-1 truncate text-left">Search</span>
            <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] sm:block">
              ⌘K
            </kbd>
          </button>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          {(can.booking || can.expense || can.cleaning || can.maintenance) && (
            <Button size="sm" onClick={openMenu} className="hidden lg:inline-flex">
              <Plus />
              New
            </Button>
          )}
          <Popover>
            <PopoverTrigger
              render={
                <Button variant="ghost" size="icon-sm" className="relative">
                  <Bell />
                  {notifications.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-primary text-[0.5625rem] font-semibold text-white">
                      {notifications.length}
                    </span>
                  )}
                  <span className="sr-only">
                    Notifications ({notifications.length} unread)
                  </span>
                </Button>
              }
            />
            <PopoverContent align="end" className="w-[min(20rem,calc(100vw-2rem))] p-0">
              <div className="border-b border-border px-4 py-3">
                <p className="text-sm font-semibold text-foreground">
                  Notifications
                </p>
              </div>
              {notifications.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                  You&apos;re all caught up.
                </p>
              ) : (
                <ul className="max-h-80 divide-y divide-border overflow-y-auto">
                  {notifications.map((n) => (
                    <li key={n.id} className="px-4 py-3">
                      <div className="flex items-start gap-2">
                        <span
                          aria-hidden
                          className={
                            n.severity === "CRITICAL"
                              ? "mt-1.5 size-1.5 shrink-0 rounded-full bg-destructive"
                              : n.severity === "WARNING"
                                ? "mt-1.5 size-1.5 shrink-0 rounded-full bg-chart-4"
                                : "mt-1.5 size-1.5 shrink-0 rounded-full bg-chart-3"
                          }
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                            {n.body}
                          </p>
                          <p className="mt-1 text-[0.6875rem] text-muted-foreground/70">
                            {formatDateLong(n.createdAt)}
                          </p>
                          {n.link && (
                            <Link
                              href={n.link}
                              className="mt-1 inline-block text-xs font-medium text-primary hover:underline"
                            >
                              Open
                            </Link>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </PopoverContent>
          </Popover>

        </div>
       </div>
      </header>

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        properties={properties}
      />
    </>
  );
}
