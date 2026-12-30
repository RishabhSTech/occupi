"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/ui/field";

async function save(body: unknown): Promise<string | null> {
  const res = await fetch("/api/prices", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (res?.ok) return null;
  const data = await res?.json().catch(() => null);
  return data?.message ?? "Could not save. Check the numbers and dates.";
}

function useSave() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function run(body: unknown) {
    setBusy(true);
    setMessage(null);
    const problem = await save(body);
    setBusy(false);
    setMessage(problem ?? "Saved.");
    if (!problem) router.refresh();
  }
  return { busy, message, run };
}

export function WeekendForm({ propertyId, percent }: { propertyId: string; percent: number }) {
  const { busy, message, run } = useSave();
  return (
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void run({ propertyId, weekendPercent: Number(new FormData(e.currentTarget).get("percent")) }); }}>
      <Field id={`w-${propertyId}`} name="percent" type="number" min={0} max={300} step="any" label="Extra on Friday and Saturday (%)" defaultValue={percent} required className="w-56" />
      <button type="submit" disabled={busy} className="btn btn-secondary">{busy ? "Saving..." : "Save"}</button>
      {message && <p role="status" className="w-full text-sm font-medium">{message}</p>}
    </form>
  );
}

export function SpecialPriceForm({ propertyId }: { propertyId: string }) {
  const { busy, message, run } = useSave();
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void run({ propertyId, first: f.get("first"), last: f.get("last"), price: Number(f.get("price")) });
      }}
    >
      <Field id={`f-${propertyId}`} name="first" type="date" label="First night" required />
      <Field id={`l-${propertyId}`} name="last" type="date" label="Last night" required />
      <Field id={`p-${propertyId}`} name="price" type="number" min={1} label="Price a night (₹)" required className="w-36" />
      <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Saving..." : "Set price"}</button>
      {message && <p role="status" className="w-full text-sm font-medium">{message}</p>}
    </form>
  );
}

export function RemovePrice({ propertyId, first, last }: { propertyId: string; first: string; last: string }) {
  const { busy, run } = useSave();
  return <button type="button" disabled={busy} className="btn btn-danger btn-sm" onClick={() => void run({ propertyId, first, last, price: null })}>Remove</button>;
}
