"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const field = "rounded border p-2";

export function NewPropertyForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const f = new FormData(event.currentTarget);
    const num = (k: string) => Number(f.get(k));
    const res = await fetch("/api/properties", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: f.get("name"), city: f.get("city"), state: f.get("state"),
        maxGuests: num("maxGuests"), bedrooms: num("bedrooms"), bathrooms: num("bathrooms"), beds: num("beds"),
        basePrice: num("basePrice"),
      }),
    });
    if (res.ok) return router.refresh();
    const data = await res.json().catch(() => ({}));
    setError(data.error === "SLUG_TAKEN" ? "You already have a property with that name." : data.error === "FORBIDDEN" ? "Your role cannot add properties." : "Check the details and try again.");
  }

  return (
    <form onSubmit={submit} className="mt-6 flex flex-col gap-2">
      <h2 className="text-lg font-medium">Add a property</h2>
      <input name="name" required placeholder="Name" className={field} />
      <input name="city" required placeholder="City" className={field} />
      <input name="state" required placeholder="State" className={field} />
      <input name="maxGuests" type="number" min={1} defaultValue={2} aria-label="Max guests" className={field} />
      <input name="bedrooms" type="number" min={0} defaultValue={1} aria-label="Bedrooms" className={field} />
      <input name="bathrooms" type="number" min={0} defaultValue={1} aria-label="Bathrooms" className={field} />
      <input name="beds" type="number" min={0} defaultValue={1} aria-label="Beds" className={field} />
      <input name="basePrice" type="number" min={0} required placeholder="Price per night (INR)" className={field} />
      <button type="submit" className="rounded bg-black p-2 text-white">Add property</button>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </form>
  );
}
