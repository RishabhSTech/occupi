"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { BookingSource, ReservationStatus } from "@prisma/client";
import {
  Ban, CalendarCheck, CheckCircle2, Loader2, Mail, MessageCircle, Pencil, Phone, Plus, RotateCcw,
  Search, SlidersHorizontal, Trash2, UserX, X,
} from "lucide-react";
import { Badge } from "@/bo/components/ui/badge";
import { Button } from "@/bo/components/ui/button";
import { Textarea } from "@/bo/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/bo/components/ui/tabs";
import { EmptyState } from "@/bo/components/site/empty-state";
import { ResponsiveSheet } from "@/bo/components/admin/responsive-sheet";
import { NativeSelect } from "@/bo/components/admin/form-fields";
import { DateRangeFilter } from "@/bo/components/admin/date-range-filter";
import { useNavigate } from "@/bo/components/admin/navigation-progress";
import { useQuickAdd } from "@/bo/components/admin/quick-add";
import { GuestCheckin } from "@/bo/components/admin/guest-checkin";
import { GuestEmail } from "@/bo/components/admin/guest-email";
import { GuestInvoice } from "@/bo/components/admin/guest-invoice";
import type { BookingRecord } from "@/bo/components/admin/booking-sheet";
import {
  SOURCE_LABELS, STATUS_LABELS, sourceBadgeClass, statusBadgeClass,
} from "@/bo/lib/admin/sources";
import { formatDateLong, formatDateRange, formatINR } from "@/bo/lib/format";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export type ReservationRow = {
  id: string;
  code: string;
  propertyName: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  source: BookingSource;
  status: ReservationStatus;
  total: number;
  /** Booking total less platform fee, host tax and other charges. */
  payout: number;
};

export type ReservationDetail = {
  id: string;
  propertyId: string;
  unitId: string;
  code: string;
  propertyName: string;
  propertyAddress: string;
  guest: { name: string; email: string | null; phone: string | null; notes: string | null };
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  source: BookingSource;
  status: ReservationStatus;
  subtotal: number;
  cleaningFee: number;
  taxes: number;
  discount: number;
  platformFee: number;
  hostTax: number;
  otherCharges: number;
  advancePaid: number;
  netPayout: number;
  total: number;
  internalNotes: string | null;
  messages: { id: string; channel: string; subject: string | null; body: string; status: string; createdAt: string }[];
  auditLogs: { id: string; userName: string; summary: string; createdAt: string }[];
};

export type ReservationViewKey = "all" | "arrivals" | "inhouse" | "departures" | "upcoming" | "pending";

function waLink(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
}

export function ReservationsView({
  reservations,
  properties,
  filters,
  counts,
  hasMore,
  matchingTotal,
  selected,
  today,
  canWrite,
}: {
  reservations: ReservationRow[];
  properties: { id: string; name: string }[];
  filters: {
    q?: string; view: ReservationViewKey; propertyId?: string; status?: string; source?: string; limit: number;
    /** Check-in range, "YYYY-MM-DD". */
    from?: string; to?: string;
  };
  counts: Record<"arrivals" | "inhouse" | "departures" | "pending", number>;
  hasMore: boolean;
  /** Final payout of all bookings matching the filters, cancelled excluded. */
  matchingTotal: { count: number; amount: number };
  selected: ReservationDetail | null;
  today: string;
  canWrite: boolean;
}) {
  // Payout totals for the rows on screen; cancelled bookings bring in no money.
  const counted = reservations.filter((r) => r.status !== "CANCELLED");
  const shownTotal = counted.reduce((sum, r) => sum + r.payout, 0);
  const cancelledShown = reservations.length - counted.length;
  const totalLabel = `Total · ${counted.length} ${counted.length === 1 ? "booking" : "bookings"}${
    cancelledShown ? ` (excl. ${cancelledShown} cancelled)` : ""
  }`;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { openBooking } = useQuickAdd();
  const { navigate } = useNavigate();
  const [query, setQuery] = useState(filters.q ?? "");
  // The booking just clicked, highlighted until the server sends its details.
  const [openingId, setOpeningId] = useState<string | null>(null);

  function pushParams(mutate: (p: URLSearchParams) => void) {
    const params = new URLSearchParams(window.location.search);
    mutate(params);
    const qs = params.toString();
    navigate(`${pathname}${qs ? `?${qs}` : ""}`);
  }
  function openRow(id: string) {
    setOpeningId(id);
    setParam("id", id);
  }
  function setParam(key: string, value: string) {
    pushParams((p) => {
      if (value) p.set(key, value);
      else p.delete(key);
      if (key !== "id" && key !== "limit") p.delete("limit");
    });
  }

  // Search as you type, without a request per keystroke.
  useEffect(() => {
    const current = searchParams.get("q") ?? "";
    if (query.trim() === current) return;
    const t = window.setTimeout(() => setParam("q", query.trim()), 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const chips: { key: ReservationViewKey; label: string; count?: number }[] = [
    { key: "all", label: "All" },
    { key: "arrivals", label: "Arriving today", count: counts.arrivals },
    { key: "inhouse", label: "Staying now", count: counts.inhouse },
    { key: "departures", label: "Leaving today", count: counts.departures },
    { key: "upcoming", label: "Upcoming" },
    { key: "pending", label: "Not paid yet", count: counts.pending },
  ];

  const activeFilters = [filters.propertyId, filters.status, filters.source, filters.from].filter(Boolean).length;
  const [filtersOpen, setFiltersOpen] = useState(false);

  function filterControls(stacked: boolean) {
    const box = (cls: string) => (stacked ? "" : cls);
    return (
      <>
        <div className={box("w-56")}>
          <NativeSelect
            value={filters.propertyId ?? ""}
            onChange={(e) => setParam("property", e.target.value)}
            aria-label="Filter by property"
            className="h-10 lg:h-10"
          >
            <option value="">All properties</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className={box("w-44")}>
          <NativeSelect
            value={filters.status ?? ""}
            onChange={(e) => setParam("status", e.target.value)}
            aria-label="Filter by status"
            className="h-10 lg:h-10"
          >
            <option value="">Any status</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className={box("w-44")}>
          <NativeSelect
            value={filters.source ?? ""}
            onChange={(e) => setParam("source", e.target.value)}
            aria-label="Filter by channel"
            className="h-10 lg:h-10"
          >
            <option value="">Any booking site</option>
            {Object.entries(SOURCE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <DateRangeFilter
          key={`${filters.from ?? ""}_${filters.to ?? ""}`}
          from={filters.from}
          to={filters.to}
          today={today}
          label="Filter by check-in date"
          onChange={(range) =>
            pushParams((p) => {
              p.delete("limit");
              if (range) {
                p.set("from", range.from);
                p.set("to", range.to);
              } else {
                p.delete("from");
                p.delete("to");
              }
            })
          }
        />
      </>
    );
  }

  return (
    <>
      <div className="flex gap-2">
      <div className="relative min-w-0 flex-1 lg:max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, phone or code"
          className="h-12 w-full rounded-full border border-border bg-card pr-10 pl-10 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 lg:h-10 lg:text-sm"
          enterKeyHint="search"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
        <button
          type="button"
          onClick={() => setFiltersOpen(true)}
          className={cn(
            "relative flex h-12 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium lg:hidden",
            activeFilters ? "border-primary bg-primary/8 text-primary" : "border-border bg-card text-foreground",
          )}
        >
          <SlidersHorizontal className="size-4" />
          Filters
          {activeFilters > 0 && (
            <span className="grid size-6 place-items-center rounded-full bg-primary text-xs font-semibold text-white">
              {activeFilters}
            </span>
          )}
        </button>
      </div>

      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
        {chips.map((c) => {
          const active = filters.view === c.key;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setParam("view", c.key === "all" ? "" : c.key)}
              className={cn(
                "flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
                active ? "border-primary bg-primary text-white" : "border-border bg-card text-foreground",
              )}
            >
              {c.label}
              {c.count !== undefined && c.count > 0 && (
                <span
                  className={cn(
                    "min-w-6 rounded-full px-2 text-xs tabular-nums",
                    active ? "bg-white/20" : "bg-muted text-muted-foreground",
                  )}
                >
                  {c.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Desktop shows the filters inline; phones get them in a sheet so the
          list starts right under the search box. */}
      <div className="mt-4 hidden flex-wrap gap-2 lg:flex">{filterControls(false)}</div>
      <ResponsiveSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        title="Filters"
        size="sm"
        footer={
          <div className="flex gap-2">
            {activeFilters > 0 && (
              <Button
                variant="outline"
                size="lg"
                onClick={() =>
                  pushParams((p) => {
                    ["property", "status", "source", "from", "to", "limit"].forEach((k) => p.delete(k));
                  })
                }
              >
                Clear all
              </Button>
            )}
            <Button size="lg" className="flex-1" onClick={() => setFiltersOpen(false)}>
              Show bookings
            </Button>
          </div>
        }
      >
        <div className="grid gap-4">{filterControls(true)}</div>
      </ResponsiveSheet>

      {reservations.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title={filters.q ? `Nothing matches "${filters.q}"` : "No bookings here"}
            description={filters.q ? "Try part of the name, or the last digits of their phone." : "Try another view or clear a filter."}
          />
          {canWrite && (
            <div className="mt-4 flex justify-center">
              <Button onClick={() => openBooking({})}>
                <Plus />
                Add booking
              </Button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="mt-4 hidden overflow-hidden soft-card lg:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left">
                  {["Booking", "Property", "Guest", "Dates", "Channel", "Status", "Payout"].map((h) => (
                    <th
                      key={h}
                      scope="col"
                      className="px-4 py-2 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase last:text-right"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reservations.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => openRow(r.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") openRow(r.id);
                    }}
                    tabIndex={0}
                    role="link"
                    aria-label={`Open booking ${r.code}`}
                    className={cn(
                      "cursor-pointer transition-colors hover:bg-muted/40 focus-visible:bg-muted/50 focus-visible:outline-none",
                      (selected?.id === r.id || openingId === r.id) && "bg-muted/60",
                    )}
                  >
                    <td className="px-4 py-2 font-mono text-xs text-muted-foreground">{r.code}</td>
                    <td className="px-4 py-2 text-foreground">{r.propertyName}</td>
                    <td className="px-4 py-2 text-foreground">{r.guestName}</td>
                    <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">
                      {formatDateRange(r.checkIn, r.checkOut)}
                      <span className="ml-2 text-xs">({r.nights}n)</span>
                    </td>
                    <td className="px-4 py-2">
                      <Badge className={sourceBadgeClass(r.source)}>{SOURCE_LABELS[r.source]}</Badge>
                    </td>
                    <td className="px-4 py-2">
                      <Badge className={statusBadgeClass(r.status)}>{STATUS_LABELS[r.status]}</Badge>
                    </td>
                    <td className="px-4 py-2 text-right font-medium tabular-nums text-foreground">{formatINR(r.payout)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border bg-muted/40">
                  <td colSpan={6} className="px-4 py-2 text-sm font-semibold text-foreground">
                    {totalLabel}
                    {hasMore && (
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        All {matchingTotal.count} matching: {formatINR(matchingTotal.amount)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right text-sm font-semibold tabular-nums text-foreground">
                    {formatINR(shownTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Phone list */}
          <ul className="mt-4 divide-y divide-border overflow-hidden soft-card lg:hidden">
            {reservations.map((r) => {
              const arriving = r.checkIn.slice(0, 10) === today;
              const leaving = r.checkOut.slice(0, 10) === today;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => openRow(r.id)}
                    className={cn(
                      "flex w-full items-start gap-4 px-4 py-4 text-left active:bg-muted/60",
                      openingId === r.id && "bg-muted/60",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-4">
                        <span className="truncate text-sm font-semibold text-foreground">{r.guestName}</span>
                        <span className="shrink-0 text-sm font-medium tabular-nums text-foreground">{formatINR(r.payout)}</span>
                      </span>
                      <span className="mt-1 block truncate text-xs text-muted-foreground">
                        {r.propertyName} · {SOURCE_LABELS[r.source]}
                      </span>
                      <span className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-foreground">
                          {formatDateRange(r.checkIn, r.checkOut)} · {r.nights}n
                        </span>
                        {r.status !== "CONFIRMED" && (
                          <Badge className={statusBadgeClass(r.status)}>{STATUS_LABELS[r.status]}</Badge>
                        )}
                        {arriving && r.status !== "CANCELLED" && (
                          <Badge className="border-chart-1/25 bg-chart-1/10 text-chart-1">Arrives today</Badge>
                        )}
                        {leaving && r.status !== "CANCELLED" && (
                          <Badge className="border-chart-4/25 bg-chart-4/10 text-chart-4">Leaves today</Badge>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Phone total */}
          <div className="mt-4 rounded-xl border border-border bg-muted/40 px-4 py-2 lg:hidden">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-semibold text-foreground">{totalLabel}</span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">{formatINR(shownTotal)}</span>
            </div>
            {hasMore && (
              <p className="mt-1 text-xs text-muted-foreground">
                All {matchingTotal.count} matching: {formatINR(matchingTotal.amount)}
              </p>
            )}
          </div>

          {hasMore && (
            <div className="mt-4 flex justify-center">
              <Button variant="outline" size="lg" className="w-full sm:w-auto lg:h-10" onClick={() => setParam("limit", String(filters.limit + 40))}>
                Show more
              </Button>
            </div>
          )}
        </>
      )}

      <ReservationDetailSheet
        selected={selected}
        today={today}
        canWrite={canWrite}
        onClose={() => {
          setOpeningId(null);
          setParam("id", "");
        }}
        onEdit={(booking) => {
          setParam("id", "");
          window.setTimeout(
            () =>
              openBooking({
                booking,
                onSaved: (id) => pushParams((p) => p.set("id", id)),
              }),
            220,
          );
        }}
      />
    </>
  );
}

function ReservationDetailSheet({
  selected,
  today,
  canWrite,
  onClose,
  onEdit,
}: {
  selected: ReservationDetail | null;
  today: string;
  canWrite: boolean;
  onClose: () => void;
  onEdit: (booking: BookingRecord) => void;
}) {
  const router = useRouter();
  // Keep the last booking on screen while the sheet animates closed.
  const [shown, setShown] = useState(selected);
  if (selected && selected !== shown) setShown(selected);
  const r = selected ?? shown;

  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState(r?.internalNotes ?? "");
  const [notesFor, setNotesFor] = useState(r?.id);
  const [tab, setTab] = useState("details");
  if (r && r.id !== notesFor) {
    setNotesFor(r.id);
    setNotes(r.internalNotes ?? "");
    setError(null);
    setTab("details");
  }

  async function call(label: string, url: string, init: RequestInit, confirmText?: string, after?: (data: Record<string, unknown>) => void) {
    if (confirmText && !window.confirm(confirmText)) return;
    setPending(label);
    setError(null);
    try {
      const res = await fetch(url, init);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "That didn't work.");
      after?.(data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work.");
    } finally {
      setPending(null);
    }
  }

  // Looks up what's linked first, so the confirmation says exactly what goes
  // with the booking (finance entries, review, check-in guests and so on).
  async function deleteBooking(id: string) {
    setPending("delete");
    setError(null);
    let lines: string[] = [];
    try {
      const res = await fetch(`/api/admin/reservations/${id}/delete-preview`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't check what's linked to this booking.");
      lines = Array.isArray(data.lines) ? data.lines : [];
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't check what's linked to this booking.");
      setPending(null);
      return;
    }
    setPending(null);
    const linked = lines.length
      ? `\n\nThis also deletes:\n${lines.map((line) => `- ${line}`).join("\n")}`
      : "";
    await call(
      "delete",
      `/api/admin/reservations/${id}`,
      { method: "DELETE" },
      `Permanently delete this cancelled booking?${linked}\n\nThis can't be undone here.`,
      () => {
        toast.success("Booking deleted", lines.length ? { description: `Also removed ${lines.join(", ")}.` } : undefined);
        onClose();
      },
    );
  }

  const json = (body: unknown): RequestInit => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!r) return null;

  const started = r.checkIn.slice(0, 10) <= today;
  const isOpen = r.status === "PENDING" || r.status === "CONFIRMED";
  const notesDirty = (notes.trim() || null) !== (r.internalNotes?.trim() || null);

  type Action = { key: string; label: string; icon: typeof Pencil; tone?: "primary" | "danger"; run: () => void };
  const actions: Action[] = !canWrite
    ? []
    : ([
        r.status === "PENDING" && {
          key: "confirm",
          label: "Confirm",
          icon: CalendarCheck,
          tone: "primary",
          run: () =>
            call(
              "confirm",
              `/api/admin/reservations/${r.id}/confirm`,
              { method: "POST" },
              r.guest.email ? `Confirm this booking? The confirmation is emailed to ${r.guest.email}.` : undefined,
              (data) => {
                toast.success("Booking confirmed", { description: "It now counts in Finance." });
                const email = data.email as { sentTo?: string; notSent?: string } | undefined;
                if (email?.sentTo) toast.success(`Confirmation emailed to ${email.sentTo}`);
                else if (email?.notSent) toast.warning("Confirmation not emailed", { description: email.notSent });
              },
            ),
        },
        r.status !== "CANCELLED" && {
          key: "edit",
          label: "Edit",
          icon: Pencil,
          run: () =>
            onEdit({
              id: r.id,
              propertyId: r.propertyId,
              unitId: r.unitId,
              checkIn: r.checkIn.slice(0, 10),
              checkOut: r.checkOut.slice(0, 10),
              adults: r.adults,
              children: r.children,
              name: r.guest.name,
              email: r.guest.email,
              phone: r.guest.phone,
              source: r.source,
              total: r.total,
              platformFee: r.platformFee,
              hostTax: r.hostTax,
              otherCharges: r.otherCharges,
              advancePaid: r.advancePaid,
            }),
        },
        r.status === "CONFIRMED" && started && {
          key: "complete",
          label: "Completed",
          icon: CheckCircle2,
          run: () => call("complete", `/api/admin/reservations/${r.id}/manage`, json({ action: "status", status: "COMPLETED" })),
        },
        r.status === "CONFIRMED" && started && {
          key: "noshow",
          label: "No-show",
          icon: UserX,
          run: () =>
            call(
              "noshow",
              `/api/admin/reservations/${r.id}/manage`,
              json({ action: "status", status: "NO_SHOW" }),
              "Mark this guest as a no-show?",
            ),
        },
        (r.status === "COMPLETED" || r.status === "NO_SHOW") && {
          key: "reopen",
          label: "Reopen",
          icon: RotateCcw,
          run: () => call("reopen", `/api/admin/reservations/${r.id}/manage`, json({ action: "status", status: "CONFIRMED" })),
        },
        isOpen && {
          key: "cancel",
          label: "Cancel",
          icon: Ban,
          tone: "danger",
          run: () =>
            call(
              "cancel",
              `/api/admin/reservations/${r.id}/cancel`,
              { method: "POST" },
              "Cancel this booking? The dates are freed up. The guest is not emailed on their own: you can send that from Messages.",
              () => toast.success("Booking cancelled"),
            ),
        },
        r.status === "CANCELLED" && {
          key: "delete",
          label: "Delete",
          icon: Trash2,
          tone: "danger",
          run: () => deleteBooking(r.id),
        },
      ].filter(Boolean) as Action[]);

  return (
    <>
    <ResponsiveSheet
      open={Boolean(selected)}
      onOpenChange={(open) => !open && onClose()}
      desktop="side"
      title={r.guest.name}
      description={
        <>
          <span className="font-mono">{r.code}</span> · {r.propertyName}
        </>
      }
      headerExtra={
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={sourceBadgeClass(r.source)}>{SOURCE_LABELS[r.source]}</Badge>
          <Badge className={statusBadgeClass(r.status)}>{STATUS_LABELS[r.status]}</Badge>
          <span className="text-xs text-muted-foreground">
            {formatDateRange(r.checkIn, r.checkOut)} · {r.nights}n
          </span>
        </div>
      }
    >
      {(r.guest.phone || r.guest.email) && (
        <div className="grid grid-cols-3 gap-2">
          {r.guest.phone ? (
            <ContactButton href={`tel:${r.guest.phone}`} icon={Phone} label="Call" />
          ) : (
            <span />
          )}
          {r.guest.phone ? (
            <ContactButton href={waLink(r.guest.phone)} icon={MessageCircle} label="WhatsApp" external />
          ) : (
            <span />
          )}
          {!r.guest.email ? (
            <span />
          ) : canWrite ? (
            <button
              type="button"
              onClick={() => setTab("messages")}
              className="flex h-14 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-card text-xs font-semibold text-foreground active:bg-muted"
            >
              <Mail className="size-4" />
              Email
            </button>
          ) : (
            <ContactButton href={`mailto:${r.guest.email}`} icon={Mail} label="Email" />
          )}
        </div>
      )}

      {actions.length > 0 && (
        <div className={cn("grid gap-2", (r.guest.phone || r.guest.email) && "mt-4", actions.length >= 3 ? "grid-cols-3" : "grid-cols-2")}>
          {actions.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={a.run}
              disabled={pending !== null}
              className={cn(
                "flex h-14 flex-col items-center justify-center gap-1 rounded-xl border text-xs font-semibold transition-colors disabled:opacity-50",
                a.tone === "primary" && "border-primary bg-primary text-white",
                a.tone === "danger" && "border-destructive/25 bg-destructive/8 text-destructive",
                !a.tone && "border-border bg-card text-foreground active:bg-muted",
              )}
            >
              {pending === a.key ? <Loader2 className="size-4 animate-spin" /> : <a.icon className="size-4" />}
              {a.label}
            </button>
          ))}
        </div>
      )}
      {r.status === "PENDING" && (
        <p className="mt-2 text-xs text-muted-foreground">
          Not confirmed yet. Confirm once you&apos;ve reached the guest and arranged payment.
        </p>
      )}
      {error && (
        <p className="mt-2 rounded-lg bg-destructive/8 px-4 py-2 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <Tabs value={tab} onValueChange={(value) => setTab(String(value))} className="mt-4">
        <TabsList className="w-full justify-start overflow-x-auto [scrollbar-width:none]">
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="payment">Money</TabsTrigger>
          <TabsTrigger value="messages">Messages</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="mt-4 space-y-6">
          <Section title="Internal notes">
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              readOnly={!canWrite}
              rows={3}
              placeholder="Only the team sees this - early check-in, advance paid, special requests…"
              className="text-base lg:text-sm"
            />
            {canWrite && notesDirty && (
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setNotes(r.internalNotes ?? "")}>
                  Discard
                </Button>
                <Button
                  size="sm"
                  disabled={pending !== null}
                  onClick={() =>
                    call("notes", `/api/admin/reservations/${r.id}/manage`, json({ action: "notes", internalNotes: notes }), undefined, () =>
                      toast.success("Notes saved"),
                    )
                  }
                >
                  {pending === "notes" && <Loader2 className="animate-spin" />}
                  Save notes
                </Button>
              </div>
            )}
          </Section>

          <Section title="Stay">
            <Row label="Property" value={r.propertyName} />
            <Row label="Address" value={r.propertyAddress} />
            <Row label="Dates" value={formatDateRange(r.checkIn, r.checkOut)} />
            <Row label="Nights" value={String(r.nights)} />
            <Row label="Guests" value={`${r.adults} adults${r.children ? `, ${r.children} children` : ""}`} />
          </Section>

          <Section title="Guest">
            <Row label="Name" value={r.guest.name} />
            {r.guest.email && <Row label="Email" value={r.guest.email} />}
            {r.guest.phone && <Row label="Phone" value={r.guest.phone} />}
            {r.guest.notes && <Row label="Guest notes" value={r.guest.notes} />}
          </Section>

          {canWrite && r.status !== "CANCELLED" && (
            <Section title="Check-in">
              <GuestCheckin reservationId={r.id} phone={r.guest.phone} />
            </Section>
          )}

          <Link
            href={`/admin/operations`}
            className="block text-center text-xs font-medium text-primary"
          >
            Plan the turnover cleaning
          </Link>
        </TabsContent>

        <TabsContent value="payment" className="mt-4 space-y-6">
          <Section title="Price breakdown">
            <Row label="Subtotal" value={formatINR(r.subtotal)} />
            {r.discount > 0 && <Row label="Discount" value={`− ${formatINR(r.discount)}`} />}
            <Row label="Cleaning fee" value={formatINR(r.cleaningFee)} />
            {r.taxes > 0 && <Row label="Taxes" value={formatINR(r.taxes)} />}
            <Row label="Total" value={formatINR(r.total)} strong />
            <Row label="Platform fee" value={`− ${formatINR(r.platformFee)}`} />
            <Row label="Host tax" value={`− ${formatINR(r.hostTax)}`} />
            <Row label="Other charges" value={`− ${formatINR(r.otherCharges)}`} />
            <Row label="Final payout" value={formatINR(r.netPayout)} strong />
          </Section>

          {r.source !== "AIRBNB" && r.source !== "AGODA" && (
            <Section title="Guest payment">
              <Row label="Advance received" value={formatINR(r.advancePaid)} />
              <Row label="To collect at check-in" value={formatINR(Math.max(0, r.total - r.advancePaid))} strong />
            </Section>
          )}

          {canWrite && <GuestInvoice key={r.id} reservationId={r.id} />}

        </TabsContent>

        <TabsContent value="messages" className="mt-4 space-y-6">
          {canWrite && (
            <Section title="Send an email">
              <GuestEmail key={r.id} reservationId={r.id} />
              {r.guest.email && (
                <a href={`mailto:${r.guest.email}`} className="block text-center text-xs font-medium text-primary">
                  Or write your own in your mail app
                </a>
              )}
            </Section>
          )}
          {r.messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">No messages logged for this booking.</p>
          ) : (
            <ul className="space-y-4">
              {r.messages.map((m) => (
                <li key={m.id} className="rounded-lg border border-border p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex gap-2">
                      <Badge className="border-border bg-muted text-muted-foreground">{m.channel.toLowerCase()}</Badge>
                      {m.status === "FAILED" && <Badge className="border-destructive/25 bg-destructive/10 text-destructive">not sent</Badge>}
                    </span>
                    <span className="text-xs text-muted-foreground">{formatDateLong(m.createdAt)}</span>
                  </div>
                  {m.subject && <p className="mt-2 text-sm font-medium text-foreground">{m.subject}</p>}
                  <p className="mt-1 line-clamp-3 text-xs whitespace-pre-line text-muted-foreground">{m.body}</p>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          {r.auditLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No changes recorded against this booking.</p>
          ) : (
            <ul className="space-y-4">
              {r.auditLogs.map((a) => (
                <li key={a.id} className="text-sm">
                  <p className="text-foreground">{a.summary}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {a.userName} · {formatDateLong(a.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </ResponsiveSheet>
    </>
  );
}

function ContactButton({
  href,
  icon: Icon,
  label,
  external,
}: {
  href: string;
  icon: typeof Phone;
  label: string;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="flex h-14 flex-col items-center justify-center gap-1 rounded-xl bg-muted text-xs font-semibold text-foreground active:bg-muted/70"
    >
      <Icon className="size-4" />
      {label}
    </a>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
      <div className="mt-2 space-y-2">{children}</div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-sm">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className={strong ? "text-right font-semibold text-foreground" : "text-right text-foreground"}>{value}</span>
    </div>
  );
}
