"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, FormError, NativeSelect, fieldControlClass } from "@/bo/components/admin/form-fields";
import { Button } from "@/bo/components/ui/button";

export function AddOwnerForm({ properties }: { properties: { id: string; name: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const f = new FormData(form);
    const number = (key: string) => Number(String(f.get(key) ?? "").replace(/,/g, ""));
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/stakeholders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: f.get("name"),
        type: f.get("type"),
        contact: f.get("contact"),
        propertyId: f.get("propertyId"),
        investmentAmount: number("amount") || 0,
        ownershipPercent: f.get("share") ? number("share") : null,
      }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError((await res?.json().catch(() => null))?.error ?? "Could not save that. Try again.");
    form.reset();
    router.refresh();
  }

  return (
    <form onSubmit={add} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Name" required>
        <input name="name" required minLength={2} maxLength={80} className={fieldControlClass} />
      </Field>
      <Field label="They are">
        <NativeSelect name="type" defaultValue="OWNER">
          <option value="OWNER">Owner</option>
          <option value="INVESTOR">Investor</option>
          <option value="PARTNER">Partner</option>
        </NativeSelect>
      </Field>
      <Field label="Phone or email">
        <input name="contact" maxLength={120} className={fieldControlClass} />
      </Field>
      <Field label="Home" required>
        <NativeSelect name="propertyId" required>
          {properties.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Money they put in (₹)">
        <input name="amount" inputMode="decimal" pattern="[0-9,.]*" placeholder="0" className={fieldControlClass} />
      </Field>
      <Field label="Their share (%)" hint="Leave empty if not agreed.">
        <input name="share" inputMode="decimal" pattern="[0-9.]*" className={fieldControlClass} />
      </Field>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-3">
        <Button type="submit" disabled={busy}>{busy ? "Saving" : "Add"}</Button>
        <FormError>{error}</FormError>
      </div>
    </form>
  );
}

export function RemoveOwnerButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!window.confirm(`Remove ${name}? Their shares are removed too.`)) return;
    setBusy(true);
    await fetch(`/api/admin/stakeholders?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    router.refresh();
  }

  return (
    <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={remove}>
      Remove
    </Button>
  );
}
