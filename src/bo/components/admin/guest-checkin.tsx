"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/bo/components/ui/button";
import { ID_TYPE_LABELS } from "@/lib/checkin/ids";
import type { Checkin, CheckinGuest } from "@/lib/checkin/service";

type Data = Omit<Checkin, "checkIn"> & { stayUrl: string; groupUrl: string };

/** One booking's stay page link and the IDs its guests have sent. */
export function GuestCheckin({ reservationId, phone }: { reservationId: string; phone?: string | null }) {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [numbers, setNumbers] = useState<Record<string, string>>({});
  const [version, setVersion] = useState(0);
  const base = `/api/admin/reservations/${reservationId}/checkin`;

  useEffect(() => {
    const abort = new AbortController();
    fetch(base, { signal: abort.signal })
      .then(async (res) => (res.ok ? setData(await res.json()) : setFailed(true)))
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      });
    return () => abort.abort();
  }, [base, version]);

  if (failed) return null;
  if (!data) return <p className="text-sm text-muted-foreground">Loading check-in…</p>;

  const digits = (phone ?? "").replace(/\D/g, "");
  const text = `Your stay details and web check-in: ${data.stayUrl}`;
  const whatsapp = `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(text)}`;
  const done = data.guests.filter((g) => g.done);

  async function show(guest: CheckinGuest) {
    const res = await fetch(`${base}/${guest.id}`).catch(() => null);
    if (!res?.ok) return void toast.error("Could not open that ID.");
    const { number } = (await res.json()) as { number: string };
    setNumbers((n) => ({ ...n, [guest.id]: number }));
  }

  async function remove(guest: CheckinGuest) {
    if (!window.confirm(`Delete ${guest.name}'s ID and its photo?`)) return;
    const res = await fetch(`${base}/${guest.id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) return void toast.error("Nothing was deleted.");
    setVersion((v) => v + 1);
  }

  return (
    <div className="space-y-3">
      <p className="text-sm">{done.length} of {data.adults} adults have sent their ID.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => navigator.clipboard.writeText(data.stayUrl).then(() => toast.success("Stay page link copied"))}>
          Copy stay page link
        </Button>
        {digits && (
          <a href={whatsapp} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-sm font-medium">
            Send on WhatsApp
          </a>
        )}
      </div>
      {done.map((g) => (
        <div key={g.id} className="rounded-lg border border-border p-3 text-sm">
          <p className="font-medium">{g.name}</p>
          <p className="text-muted-foreground">
            {g.idType ? `${ID_TYPE_LABELS[g.idType]} ${numbers[g.id] ?? g.maskedNumber}` : "Photo only"}
          </p>
          <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold">
            {g.maskedNumber && !numbers[g.id] && <button type="button" className="text-primary" onClick={() => show(g)}>Show number</button>}
            {g.hasPhoto && <a className="text-primary" href={`${base}/${g.id}?photo=1`} target="_blank" rel="noreferrer">Open photo</a>}
            <button type="button" className="text-destructive" onClick={() => remove(g)}>Delete ID</button>
          </div>
        </div>
      ))}
    </div>
  );
}
