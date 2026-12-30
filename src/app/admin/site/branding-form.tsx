"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/ui/field";

type Branding = { name: string; tagline: string; brandColor: string; contactPhone: string; contactEmail: string; whatsapp: string };

export function BrandingForm({ initial }: { initial: Branding }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [colour, setColour] = useState(initial.brandColor);
  const [busy, setBusy] = useState(false);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const body = Object.fromEntries(Object.keys(initial).map((k) => [k, String(f.get(k) ?? "")]));
    setBusy(true);
    const res = await fetch("/api/branding", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    setMessage(res.ok ? "Saved." : "Could not save. Check the colour (like #1f6f5c) and phone numbers.");
    if (res.ok) router.refresh();
  }
  return (
    <form onSubmit={(e) => void save(e)} className="mt-4 grid gap-4 sm:grid-cols-2">
      <Field id="b-name" name="name" label="Business name" defaultValue={initial.name} required maxLength={80} />
      <Field id="b-tagline" name="tagline" label="Tagline" defaultValue={initial.tagline} maxLength={120} />
      <div className="flex items-end gap-3 sm:col-span-2">
        <input type="color" aria-label="Pick a colour" value={/^#[0-9a-fA-F]{6}$/.test(colour) ? colour : "#000000"} onChange={(e) => setColour(e.target.value)} className="h-11 w-14 cursor-pointer rounded-md lg:h-8.5 border border-input bg-card p-1" />
        <Field id="b-colour" name="brandColor" label="Brand colour" value={colour} onChange={(e) => setColour(e.target.value)} pattern="#[0-9a-fA-F]{6}" className="max-w-40" />
      </div>
      <Field id="b-phone" name="contactPhone" label="Phone" type="tel" defaultValue={initial.contactPhone} maxLength={20} />
      <Field id="b-whatsapp" name="whatsapp" label="WhatsApp number" type="tel" defaultValue={initial.whatsapp} maxLength={20} hint="With the country code, like +91." />
      <Field id="b-email" name="contactEmail" label="Email" type="email" defaultValue={initial.contactEmail} className="sm:col-span-2" />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Saving..." : "Save branding"}</button>
        {message && <p role="status" className="font-medium">{message}</p>}
      </div>
    </form>
  );
}
