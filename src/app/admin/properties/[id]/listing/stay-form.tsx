"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/bo/components/ui/button";
import { Input } from "@/bo/components/ui/input";
import { Textarea } from "@/bo/components/ui/textarea";
import type { StayInfoInput } from "@/lib/stay/info";

export function StayForm({ propertyId, initial }: { propertyId: string; initial: StayInfoInput }) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof StayInfoInput) => (e: { target: { value: string } }) => setValue((v) => ({ ...v, [key]: e.target.value }));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const res = await fetch(`/api/admin/properties/${propertyId}/stay-info`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(value) }).catch(() => null);
    setBusy(false);
    if (res?.ok) toast.success("Saved");
    else toast.error("Nothing was saved. Please try again.");
  }

  return (
    <form onSubmit={save} className="space-y-4 rounded-2xl border border-border bg-card p-6">
      <div>
        <h2 className="text-lg font-semibold">Stay page</h2>
        <p className="text-sm text-muted-foreground">Only a guest with a confirmed booking sees these, until they check out.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">Wi-Fi name<Input className="mt-2 h-10" value={value.wifiName} onChange={set("wifiName")} maxLength={100} autoComplete="off" /></label>
        <label className="block text-sm font-semibold">Wi-Fi password<Input className="mt-2 h-10" value={value.wifiPassword} onChange={set("wifiPassword")} maxLength={100} autoComplete="off" /></label>
      </div>
      <label className="block text-sm font-semibold">How to get in<Textarea className="mt-2" rows={3} value={value.arrivalNote} onChange={set("arrivalNote")} maxLength={1000} placeholder="Gate, key box, caretaker, parking" /></label>
      <p className="text-xs text-muted-foreground">House rules and check-in times come from the guest page section.</p>
      <Button type="submit" disabled={busy}>{busy ? "Saving" : "Save stay details"}</Button>
    </form>
  );
}
