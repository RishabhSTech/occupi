"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, SelectField } from "@/components/ui/field";
import { formatINR } from "@/lib/format";

type Quote = { nightCount: number; subtotal: number; cleaningFee: number; taxes: number; total: number };

export function BookingForm({ properties, defaults = {} }: { properties: { id: string; name: string }[]; defaults?: { propertyId?: string; checkIn?: string; checkOut?: string; name?: string; phone?: string; email?: string; adults?: number; enquiryId?: string } }) {
  const router = useRouter();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function preview(form: HTMLFormElement) {
    setMessage(null);
    const f = new FormData(form);
    const qs = new URLSearchParams({ propertyId: String(f.get("propertyId")), checkIn: String(f.get("checkIn")), checkOut: String(f.get("checkOut")) });
    const res = await fetch(`/api/quote?${qs}`);
    if (!res.ok) return setMessage("Choose a check-in date and a later check-out date.");
    setQuote((await res.json()).quote);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setBusy(true);
    const f = new FormData(event.currentTarget);
    const res = await fetch("/api/reservations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        propertyId: f.get("propertyId"), checkIn: f.get("checkIn"), checkOut: f.get("checkOut"),
        adults: Number(f.get("adults")), guest: { name: f.get("name"), email: f.get("email") || null, phone: f.get("phone") || null },
      }),
    });
    if (res.ok) {
      // The request is answered once the booking exists.
      if (defaults.enquiryId) await fetch(`/api/enquiries/${defaults.enquiryId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "HANDLED" }) }).catch(() => null);
      return router.push("/admin/calendar");
    }
    setBusy(false);
    const data = await res.json().catch(() => ({}));
    setMessage(res.status === 409 ? (data.message ?? "Those dates are taken.") : data.message ?? "Check the details and try again.");
  }

  return (
    <form onSubmit={submit} className="panel grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
      <SelectField id="propertyId" name="propertyId" label="Home" required defaultValue={defaults.propertyId} className="sm:col-span-2" onChange={() => setQuote(null)}>
        {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </SelectField>
      <Field id="checkIn" name="checkIn" label="Check-in" type="date" required defaultValue={defaults.checkIn} onChange={() => setQuote(null)} />
      <Field id="checkOut" name="checkOut" label="Check-out" type="date" required defaultValue={defaults.checkOut} onChange={() => setQuote(null)} />
      <Field id="name" name="name" label="Guest name" defaultValue={defaults.name} required />
      <Field id="adults" name="adults" label="Guests" type="number" min={1} defaultValue={defaults.adults ?? 2} required />
      <Field id="phone" name="phone" label="Phone (optional)" type="tel" defaultValue={defaults.phone} />
      <Field id="email" name="email" label="Email (optional)" type="email" defaultValue={defaults.email} />
      {quote && (
        <dl role="status" className="rounded-xl bg-mist p-4 sm:col-span-2">
          <div className="flex justify-between"><dt>{quote.nightCount} {quote.nightCount === 1 ? "night" : "nights"}</dt><dd className="tabular-nums">{formatINR(quote.subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Cleaning fee</dt><dd className="tabular-nums">{formatINR(quote.cleaningFee)}</dd></div>
          <div className="flex justify-between"><dt>Tax</dt><dd className="tabular-nums">{formatINR(quote.taxes)}</dd></div>
          <div className="mt-2 flex justify-between border-t border-border pt-2 text-lg font-bold"><dt>Total</dt><dd className="tabular-nums">{formatINR(quote.total)}</dd></div>
        </dl>
      )}
      {message && <p role="alert" className="font-medium text-destructive sm:col-span-2">{message}</p>}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Saving..." : "Create booking"}</button>
        <button type="button" className="btn btn-secondary" onClick={(e) => void preview(e.currentTarget.form!)}>Show price</button>
      </div>
    </form>
  );
}
