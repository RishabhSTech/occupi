"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Branding = { name: string; tagline: string; brandColor: string; contactPhone: string; contactEmail: string; whatsapp: string };

export function BrandingForm({ initial }: { initial: Branding }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const body = Object.fromEntries(Object.keys(initial).map((k) => [k, String(f.get(k) ?? "")]));
    const res = await fetch("/api/branding", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setMessage(res.ok ? "Saved." : "Could not save. Check the colour (like #1f6f5c) and phone numbers.");
    if (res.ok) router.refresh();
  }
  const input = "rounded border px-2 py-1";
  return (
    <form onSubmit={(e) => void save(e)} className="mt-3 flex flex-col gap-2">
      <label className="flex flex-col">Business name<input name="name" defaultValue={initial.name} required maxLength={80} className={input} /></label>
      <label className="flex flex-col">Tagline<input name="tagline" defaultValue={initial.tagline} maxLength={120} className={input} /></label>
      <label className="flex flex-col">Brand colour<input name="brandColor" defaultValue={initial.brandColor} pattern="#[0-9a-fA-F]{6}" className={input} /></label>
      <label className="flex flex-col">Phone<input name="contactPhone" defaultValue={initial.contactPhone} maxLength={20} className={input} /></label>
      <label className="flex flex-col">Email<input name="contactEmail" type="email" defaultValue={initial.contactEmail} className={input} /></label>
      <label className="flex flex-col">WhatsApp number<input name="whatsapp" defaultValue={initial.whatsapp} maxLength={20} className={input} /></label>
      <button type="submit" className="self-start rounded border px-3 py-1">Save</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
