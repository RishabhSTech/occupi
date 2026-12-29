"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/ui/field";

export function NewPropertyForm() {
  const router = useRouter();
  const [error, setError] = useState<React.ReactNode>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = event.currentTarget;
    const f = new FormData(form);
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
    setBusy(false);
    if (res.ok) {
      form.reset();
      return router.refresh();
    }
    const data = await res.json().catch(() => ({}));
    setError(
      res.status === 402 ? <>Your plan allows no more homes. <Link className="link" href="/admin/billing">See plans</Link></>
      : data.error === "SLUG_TAKEN" ? "You already have a home with that name."
      : data.error === "FORBIDDEN" ? "Your role cannot add homes."
      : "Check the details and try again.",
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
      <Field id="p-name" name="name" label="Name of the home" required className="col-span-2 sm:col-span-4" />
      <Field id="p-city" name="city" label="City" required className="col-span-1 sm:col-span-2" />
      <Field id="p-state" name="state" label="State" required className="col-span-1 sm:col-span-2" />
      <Field id="p-guests" name="maxGuests" label="Sleeps" type="number" min={1} defaultValue={2} required />
      <Field id="p-bedrooms" name="bedrooms" label="Bedrooms" type="number" min={0} defaultValue={1} required />
      <Field id="p-beds" name="beds" label="Beds" type="number" min={0} defaultValue={1} required />
      <Field id="p-baths" name="bathrooms" label="Bathrooms" type="number" min={0} defaultValue={1} required />
      <Field id="p-price" name="basePrice" label="Price per night (₹)" type="number" min={0} required className="col-span-2" />
      {error && <p role="alert" className="col-span-2 font-medium text-destructive sm:col-span-4">{error}</p>}
      <div className="col-span-2 sm:col-span-4">
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Saving..." : "Add home"}</button>
      </div>
    </form>
  );
}
