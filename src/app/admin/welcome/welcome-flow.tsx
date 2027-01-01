"use client";

import Link from "next/link";
import { useState } from "react";
import { Field } from "@/components/ui/field";

export function WelcomeFlow({ businessName, siteUrl }: { businessName: string; siteUrl: string }) {
  const [step, setStep] = useState<"property" | "done">("property");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(false);
  const [homeId, setHomeId] = useState<string | null>(null);

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const f = new FormData(event.currentTarget);
    const res = await fetch("/api/properties", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: f.get("name"), city: f.get("city"), state: f.get("state"), basePrice: Number(f.get("basePrice")), maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2 }),
    }).catch(() => null);
    setBusy(false);
    if (!res) return setError("No connection. Check your internet and try again.");
    if (res.status === 402) return setLimit(true);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return setError(
        data.error === "SLUG_INVALID" ? "Give the home a name with at least 3 English letters or numbers."
          : data.error === "SLUG_TAKEN" ? "You already have a home with that name."
            : "Check the name, city, state and price, then try again.",
      );
    }
    setHomeId(data.property?.id ?? null);
    setStep("done");
  }

  const steps = (at: number) => (
    <div>
      <p className="font-semibold text-primary">Step {at} of 3</p>
      <div role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={3} aria-valuenow={at} className="mt-2 flex gap-2">
        {[1, 2, 3].map((n) => <span key={n} className={`h-2 flex-1 rounded-full ${n <= at ? "bg-primary" : "bg-secondary"}`} />)}
      </div>
    </div>
  );
  if (step === "done") {
    return (
      <div className="panel mx-auto flex max-w-xl flex-col gap-4 p-6 sm:p-8">
        {steps(3)}
        <h1 className="text-3xl">{businessName} is set up</h1>
        <p className="text-muted-foreground">Your home is saved as a draft. Add photos and set it to Live, and it appears on your booking site. Your first home is free for a month:</p>
        <p className="rounded-xl bg-mist px-4 py-2 text-lg font-semibold break-all">{siteUrl.replace(/^https?:\/\//, "")}</p>
        <Link href={homeId ? `/admin/properties/${homeId}/listing` : "/admin/properties"} className="btn btn-primary btn-lg">Add photos</Link>
        <Link href="/admin" className="link self-center">Go to Today</Link>
      </div>
    );
  }
  return (
    <form onSubmit={add} className="panel mx-auto flex max-w-xl flex-col gap-4 p-6 sm:p-8">
      {steps(2)}
      <h1 className="text-3xl">Add your first home</h1>
      <p className="text-muted-foreground">Just the basics. You can change them later.</p>
      <Field id="name" name="name" label="Name of the home" required />
      <div className="grid grid-cols-2 gap-4">
        <Field id="city" name="city" label="City" required />
        <Field id="state" name="state" label="State" required />
      </div>
      <Field id="basePrice" name="basePrice" label="Price per night (₹)" type="number" min={1} required />
      {limit && <p role="alert" className="font-medium text-destructive">You have reached the limit of saved homes. <Link className="link" href="/contact">Talk to us</Link></p>}
      {error && <p role="alert" className="font-medium text-destructive">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary btn-lg">{busy ? "Saving..." : "Save home"}</button>
      <Link href="/admin" className="link self-center">Skip for now</Link>
    </form>
  );
}
