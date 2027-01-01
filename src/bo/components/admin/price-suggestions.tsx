"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/bo/components/ui/button";
import { Switch } from "@/bo/components/ui/switch";
import { formatINR } from "@/bo/lib/format";
import type { Holiday } from "@/lib/pricing/holidays";
import type { HomeSuggestions } from "@/lib/pricing/suggestions";

const FIRST = 8;

const day = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

async function post(url: string, body: unknown): Promise<string | null> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (res?.ok) return null;
  return (await res?.json().catch(() => null))?.error ?? "Could not save that. Try again.";
}

function HomeCard({ home }: { home: HomeSuggestions }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const { suggestions } = home;
  const shown = all ? suggestions : suggestions.slice(0, FIRST);
  const chosen = suggestions.filter((s) => picked.has(s.date));

  async function choose(action: "use" | "skip", rows: typeof suggestions) {
    setBusy(true);
    const error = await post("/api/admin/pricing/suggestions", {
      propertyId: home.propertyId,
      action,
      nights: rows.map((s) => ({ date: s.date, price: s.suggested })),
    });
    setBusy(false);
    if (error) toast.error(error);
    else toast.success(`${action === "use" ? "Used" : "Skipped"} ${rows.length} ${rows.length === 1 ? "price" : "prices"}`);
    setPicked(new Set());
    router.refresh();
  }

  function toggle(date: string) {
    const next = new Set(picked);
    if (!next.delete(date)) next.add(date);
    setPicked(next);
  }

  return (
    <section className="soft-card overflow-hidden">
      <header className="border-b border-border p-6">
        <h2 className="font-heading text-base text-foreground">{home.name}</h2>
        <p className="text-xs text-muted-foreground">
          Never below {formatINR(home.lowest)}, {home.lowestIsTheirs ? "your lowest price" : "four fifths of your base price"}.
        </p>
      </header>
      {suggestions.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">Nothing to change in the next 90 nights.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-6 py-2">
            <label className="mr-auto flex min-h-10 items-center gap-4 text-sm text-foreground">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={chosen.length === suggestions.length}
                onChange={(e) => {
                  setPicked(new Set(e.target.checked ? suggestions.map((s) => s.date) : []));
                  if (e.target.checked) setAll(true);
                }}
              />
              Pick all {suggestions.length}
            </label>
            <Button size="sm" disabled={busy || !chosen.length} onClick={() => choose("use", chosen)}>
              Use picked{chosen.length ? ` (${chosen.length})` : ""}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy || !chosen.length} onClick={() => choose("skip", chosen)}>
              Skip picked
            </Button>
          </div>
          <ul className="text-sm">
            {shown.map((s) => (
              <li key={s.date} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-6 py-4 last:border-b-0">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  aria-label={`Pick ${day(s.date)}`}
                  checked={picked.has(s.date)}
                  onChange={() => toggle(s.date)}
                />
                <span className="min-w-0 flex-1 basis-40">
                  <span className="block font-medium text-foreground">{day(s.date)}</span>
                  <span className="block text-xs text-muted-foreground">{s.reasons.join(". ")}</span>
                </span>
                <span className="text-right tabular-nums">
                  <span className="text-muted-foreground line-through">{formatINR(s.current)}</span>{" "}
                  <span className="text-base font-semibold text-foreground">{formatINR(s.suggested)}</span>
                  <span className={`block text-xs ${s.percent > 0 ? "text-primary" : "text-muted-foreground"}`}>
                    {s.percent > 0 ? `${s.percent}% more` : `${-s.percent}% less`}
                  </span>
                </span>
                <span className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => choose("use", [s])}>Use</Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => choose("skip", [s])}>Skip</Button>
                </span>
              </li>
            ))}
          </ul>
          {suggestions.length > FIRST && (
            <div className="border-t border-border px-6 py-2">
              <Button size="sm" variant="ghost" onClick={() => setAll(!all)}>
                {all ? "Show fewer" : `Show all ${suggestions.length}`}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function HolidayList({ holidays }: { holidays: (Holiday & { on: boolean })[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");

  async function change(id: string, on: boolean) {
    setBusy(id);
    const error = await post("/api/admin/pricing/holidays", { id, on });
    setBusy("");
    if (error) toast.error(error);
    router.refresh();
  }

  return (
    <details className="soft-card overflow-hidden">
      <summary className="cursor-pointer p-6 text-sm font-medium text-foreground">
        Holidays Occupi watches ({holidays.filter((h) => h.on).length} on)
      </summary>
      <ul className="border-t border-border text-sm">
        {holidays.map((h) => (
          <li key={h.id} className="flex items-center justify-between gap-4 border-b border-border px-6 py-2 last:border-b-0">
            <label htmlFor={`holiday-${h.id}`} className="min-w-0">
              <span className="block text-foreground">{h.name}</span>
              <span className="block text-xs text-muted-foreground">
                {day(h.from)} to {day(h.to)}, {h.lift}% more
              </span>
            </label>
            <Switch id={`holiday-${h.id}`} checked={h.on} disabled={busy === h.id} onCheckedChange={(on) => change(h.id, on)} />
          </li>
        ))}
      </ul>
    </details>
  );
}

export function PriceSuggestions({ homes, holidays }: { homes: HomeSuggestions[]; holidays: (Holiday & { on: boolean })[] }) {
  return (
    <div className="space-y-4 pt-4">
      <p className="text-sm text-muted-foreground">
        Nothing changes until you choose Use. A used price shows on your booking site only, so set it on Airbnb
        yourself. You can remove it under Your prices, in Date overrides.
      </p>
      {homes.length === 0 && <p className="text-sm text-muted-foreground">Add a home with a base price to see suggestions.</p>}
      {homes.map((home) => <HomeCard key={home.propertyId} home={home} />)}
      <HolidayList holidays={holidays} />
    </div>
  );
}
