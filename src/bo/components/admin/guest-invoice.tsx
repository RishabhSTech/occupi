"use client";

import { useEffect, useState } from "react";
import { FileText, Loader2 } from "lucide-react";
import { Field } from "@/bo/components/admin/form-fields";
import { Button } from "@/bo/components/ui/button";
import { Input } from "@/bo/components/ui/input";
import type { GuestInvoiceState } from "@/lib/billing/guest-invoice";

/** The guest's GST invoice for one booking. Shows nothing for a business without the GST add-on. */
export function GuestInvoice({ reservationId }: { reservationId: string }) {
  const [info, setInfo] = useState<GuestInvoiceState | null>(null);
  const [buyerName, setBuyerName] = useState("");
  const [buyerGstin, setBuyerGstin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const path = `/api/admin/reservations/${reservationId}/invoice`;

  useEffect(() => {
    const abort = new AbortController();
    fetch(path, { signal: abort.signal })
      .then(async (res) => (res.ok ? setInfo((await res.json()) as GuestInvoiceState) : setInfo(null)))
      .catch(() => undefined);
    return () => abort.abort();
  }, [path]);

  async function make(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ buyerName, buyerGstin }) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { number?: string; message?: string } | null;
    setBusy(false);
    if (res?.ok && data?.number) setInfo({ state: "issued", number: data.number });
    else setError(data?.message ?? "Couldn't make the invoice. Try again.");
  }

  if (!info || info.state === "off") return null;

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-foreground">GST invoice</h3>
      {info.state === "blocked" && <p className="text-sm text-muted-foreground">{info.reason}</p>}
      {info.state === "issued" && (
        <a href={`${path}?view=1`} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm font-medium text-primary">
          <FileText className="size-4" aria-hidden />Open invoice {info.number}
        </a>
      )}
      {info.state === "ready" && (
        <form onSubmit={make} className="space-y-4">
          <Field label="Bill to" hint="Leave empty for the guest's name.">
            <Input value={buyerName} onChange={(e) => setBuyerName(e.target.value)} maxLength={120} />
          </Field>
          <Field label="Their GSTIN" hint="Only if they want it on the invoice.">
            <Input value={buyerGstin} onChange={(e) => setBuyerGstin(e.target.value)} maxLength={20} />
          </Field>
          {info.inclusive && <p className="text-sm text-muted-foreground">No tax was added to this booking, so its total is read as including GST.</p>}
          {error && <p className="rounded-lg bg-destructive/8 px-4 py-2 text-sm text-destructive" role="alert">{error}</p>}
          <p className="text-xs text-muted-foreground">An issued invoice can&apos;t be changed.</p>
          <Button type="submit" size="lg" className="w-full lg:h-10" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <FileText />}
            Make invoice
          </Button>
        </form>
      )}
    </div>
  );
}
