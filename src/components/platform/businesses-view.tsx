"use client";

import { AlertTriangle, CheckCircle2, ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { day, filterBusinesses, FILTERS, needsYou, type FilterId } from "@/lib/platform/insights";
import type { Snapshot } from "@/lib/platform/types";
import { PlanBadges, SetupBar } from "./parts";

const COLUMNS = "lg:grid-cols-[minmax(0,2fr)_12rem_6rem_8rem_8rem_6rem_1rem]";

export function BusinessesView({ data, initialQuery = "", initialFilter = "all" }: { data: Snapshot; initialQuery?: string; initialFilter?: FilterId }) {
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<FilterId>(initialFilter);
  const needing = new Set(needsYou(data).map((t) => t.businessId));
  const rows = filterBusinesses(data.businesses, filter, query, needing);

  return (
    <AdminPage>
      <PageHeader title="Businesses" description={`${rows.length} of ${data.businesses.length} shown`} />

      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Show" className="no-scrollbar flex gap-2 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`h-8 shrink-0 rounded-full border px-4 text-sm font-medium ${filter === f.id ? "border-primary bg-primary text-white" : "border-border bg-card"}`}
            >
              {f.label}
              <span className="ml-2 tabular-nums opacity-70">{filterBusinesses(data.businesses, f.id, "", needing).length}</span>
            </button>
          ))}
        </div>
        <label className="flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 lg:w-72">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input type="search" aria-label="Search by name, owner or email" placeholder="Name, owner or email" value={query} onChange={(e) => setQuery(e.target.value)} className="min-w-0 flex-1 !bg-transparent text-sm outline-none" />
        </label>
      </div>

      <div className="soft-card mt-4 overflow-hidden">
        <div aria-hidden className={`hidden gap-4 border-b border-border bg-muted px-4 py-2 text-xs font-semibold text-muted-foreground lg:grid ${COLUMNS}`}>
          <span>Business</span><span>Plan</span><span>Homes live</span><span>Setup</span><span>Paid until</span><span>Syncing</span><span />
        </div>
        {rows.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">{data.businesses.length === 0 ? "No businesses yet." : "No business matches. Try another word or choose All."}</p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((b) => {
              const broken = b.inbox === "error" || b.calendarsFailing > 0;
              const connected = b.inbox === "ok" || b.calendars > 0;
              return (
                <li key={b.id}>
                  <Link href={`/platform/businesses/${b.id}`} className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 hover:bg-muted lg:grid ${COLUMNS}`}>
                    <span className="min-w-0 basis-full lg:basis-auto">
                      <span className="block truncate text-sm font-semibold">{b.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{[b.ownerName, b.ownerEmail].filter(Boolean).join(" · ") || b.slug}</span>
                    </span>
                    <PlanBadges b={b} />
                    <span className="text-sm tabular-nums">{b.live} of {b.homes}<span className="lg:hidden"> homes live</span></span>
                    <SetupBar b={b} />
                    <span className="text-sm tabular-nums">{b.paidUntil ? day(b.paidUntil) : <span className="text-muted-foreground max-lg:hidden">Not set</span>}</span>
                    <span className="flex items-center gap-2 text-sm">
                      {broken ? <><AlertTriangle className="size-4 text-destructive" aria-hidden />Failing</> : connected ? <><CheckCircle2 className="size-4 text-chart-1" aria-hidden />Working</> : <span className="text-muted-foreground max-lg:hidden">None</span>}
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground max-lg:hidden" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AdminPage>
  );
}
