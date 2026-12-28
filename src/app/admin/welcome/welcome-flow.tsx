"use client";

import Link from "next/link";
import { useState } from "react";
import { Field } from "@/components/ui/field";

export function WelcomeFlow({ businessName, siteUrl }: { businessName: string; siteUrl: string }) {
  const [step, setStep] = useState<"property" | "done">("property");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(false);

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const f = new FormData(event.currentTarget);
    const res = await fetch("/api/properties", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: f.get("name"), city: f.get("city"), state: f.get("state"), basePrice: Number(f.get("basePrice")), maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2 }),
    });
    setBusy(false);
    if (res.status === 402) return setLimit(true);
    if (!res.ok) return setError("Check the details and try again.");
    setStep("done");
  }

  const btn = "inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50";
  if (step === "done") {
    return (
      <div className="mx-auto flex max-w-lg flex-col gap-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Step 3 of 3</p>
        <h1 className="text-2xl font-semibold">{businessName} is set up</h1>
        <p className="text-sm text-muted-foreground">Your property is saved as a draft. Add photos and make it live, and it appears on your booking site:</p>
        <p className="break-all rounded-lg border border-border bg-card p-3 text-sm font-medium">{siteUrl}</p>
        <Link href="/admin/properties" className={btn}>Add photos and go live</Link>
        <Link href="/admin" className="text-center text-sm underline">Go to Today</Link>
      </div>
    );
  }
  return (
    <form onSubmit={add} className="mx-auto flex max-w-lg flex-col gap-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Step 2 of 3</p>
      <div role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={3} aria-valuenow={2} className="h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full w-2/3 bg-primary" /></div>
      <h1 className="text-2xl font-semibold">Add your first property</h1>
      <p className="text-sm text-muted-foreground">Just the basics. You can change anything later.</p>
      <Field id="name" name="name" label="Property name" required />
      <div className="grid grid-cols-2 gap-3">
        <Field id="city" name="city" label="City" required />
        <Field id="state" name="state" label="State" required />
      </div>
      <Field id="basePrice" name="basePrice" label="Price per night (Rs)" type="number" min={1} required />
      {limit && <p role="alert" className="text-sm text-destructive">Your plan allows no more properties. <Link className="underline" href="/admin/billing">See plans</Link></p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <button type="submit" disabled={busy} className={btn}>{busy ? "Saving..." : "Save property"}</button>
      <Link href="/admin" className="text-center text-sm underline">Skip for now</Link>
    </form>
  );
}
