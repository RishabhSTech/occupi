"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Quote = { nightCount: number; subtotal: number; cleaningFee: number; taxes: number; total: number };

export function BookingForm({ properties, defaults = {} }: { properties: { id: string; name: string }[]; defaults?: { propertyId?: string; checkIn?: string; checkOut?: string } }) {
  const router = useRouter();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function preview(form: HTMLFormElement) {
    setMessage(null);
    const f = new FormData(form);
    const qs = new URLSearchParams({ propertyId: String(f.get("propertyId")), checkIn: String(f.get("checkIn")), checkOut: String(f.get("checkOut")) });
    const res = await fetch(`/api/quote?${qs}`);
    if (!res.ok) return setMessage("Check the property and dates.");
    setQuote((await res.json()).quote);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    const f = new FormData(event.currentTarget);
    const res = await fetch("/api/reservations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        propertyId: f.get("propertyId"), checkIn: f.get("checkIn"), checkOut: f.get("checkOut"),
        adults: Number(f.get("adults")), guest: { name: f.get("name"), email: f.get("email") || null, phone: f.get("phone") || null },
      }),
    });
    if (res.ok) return router.push("/admin/calendar");
    const data = await res.json().catch(() => ({}));
    setMessage(res.status === 409 ? (data.message ?? "Those dates are taken.") : data.message ?? "Check the details and try again.");
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <select name="propertyId" required defaultValue={defaults.propertyId} className="rounded border p-2">
        {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <label>Check-in <input name="checkIn" type="date" required defaultValue={defaults.checkIn} className="rounded border p-1" onChange={() => setQuote(null)} /></label>
      <label>Check-out <input name="checkOut" type="date" required defaultValue={defaults.checkOut} className="rounded border p-1" onChange={() => setQuote(null)} /></label>
      <input name="adults" type="number" min={1} defaultValue={2} aria-label="Adults" className="rounded border p-2" />
      <input name="name" required placeholder="Guest name" className="rounded border p-2" />
      <input name="email" type="email" placeholder="Guest email" className="rounded border p-2" />
      <input name="phone" placeholder="Guest phone" className="rounded border p-2" />
      <button type="button" className="rounded border p-2" onClick={(e) => void preview(e.currentTarget.form!)}>Show price</button>
      {quote && (
        <p>{quote.nightCount} nights: Rs {quote.subtotal} + cleaning Rs {quote.cleaningFee} + tax Rs {quote.taxes} = <strong>Rs {quote.total}</strong></p>
      )}
      <button type="submit" className="rounded bg-black p-2 text-white">Create booking</button>
      {message && <p role="alert" className="text-red-700">{message}</p>}
    </form>
  );
}
