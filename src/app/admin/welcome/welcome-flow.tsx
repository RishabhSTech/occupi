"use client";

import Link from "next/link";
import { useState } from "react";
import { PhotoPicker } from "@/components/property/photo-picker";
import { Field } from "@/components/ui/field";
import { CopyButton } from "../share/copy-button";

type Step = "property" | "photo" | "live" | "done";
const NUMBER: Record<Step, number> = { property: 2, photo: 3, live: 4, done: 4 };
const btn = "inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50";

export function WelcomeFlow({ businessName, siteUrl, draft }: { businessName: string; siteUrl: string; draft: { id: string; hasPhoto: boolean } | null }) {
  const [step, setStep] = useState<Step>(!draft ? "property" : draft.hasPhoto ? "live" : "photo");
  const [propertyId, setPropertyId] = useState(draft?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [awaitingPayment, setAwaitingPayment] = useState(false);

  async function send(url: string, method: string, body: unknown) {
    setError(null);
    setBusy(true);
    const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    return res;
  }

  async function addProperty(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const res = await send("/api/properties", "POST", {
      name: f.get("name"), city: f.get("city"), state: f.get("state"), basePrice: Number(f.get("basePrice")),
      maxGuests: Number(f.get("maxGuests")), bedrooms: Number(f.get("bedrooms")), beds: Number(f.get("beds")), bathrooms: Number(f.get("bathrooms")),
    });
    if (res?.status === 402) return setError("You have saved the most properties we allow. Archive one first.");
    if (res?.status === 409) return setError("You already have a property with that name. Use a different one.");
    if (!res?.ok) return setError("Check the details and try again.");
    setPropertyId((await res.json()).property.id);
    setStep("photo");
  }

  async function addPhoto(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const res = await send(`/api/properties/${propertyId}/photos`, "POST", { url: f.get("url") });
    if (!res?.ok) return setError("Use a photo link that starts with https://");
    setStep("live");
  }

  async function goLive() {
    const res = await send(`/api/properties/${propertyId}`, "PATCH", { status: "ACTIVE" });
    if (res?.status === 402) return setAwaitingPayment(true);
    if (!res?.ok) return setError("Could not make it live. Try again.");
    setStep("done");
  }

  const alert = error && <p role="alert" className="text-sm text-destructive">{error}</p>;
  const skip = <Link href="/admin" className="text-center text-sm underline">Finish later</Link>;

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      {step !== "done" && (
        <div>
          <p className="text-sm text-muted-foreground">Step {NUMBER[step]} of 4</p>
          <div role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={4} aria-valuenow={NUMBER[step]} className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-primary" style={{ width: `${NUMBER[step] * 25}%` }} /></div>
        </div>
      )}
      {step === "property" && (
        <form onSubmit={(e) => void addProperty(e)} className="flex flex-col gap-4">
          <h1 className="text-2xl font-semibold">Add your first property</h1>
          <p className="text-sm text-muted-foreground">Guests see these details, so use the real numbers. You can change them later.</p>
          <Field id="name" name="name" label="Property name" required />
          <div className="grid grid-cols-2 gap-3">
            <Field id="city" name="city" label="City or town" required />
            <Field id="state" name="state" label="State" required />
            <Field id="maxGuests" name="maxGuests" label="Sleeps how many" type="number" inputMode="numeric" min={1} required />
            <Field id="bedrooms" name="bedrooms" label="Bedrooms" type="number" inputMode="numeric" min={0} required />
            <Field id="beds" name="beds" label="Beds" type="number" inputMode="numeric" min={0} required />
            <Field id="bathrooms" name="bathrooms" label="Bathrooms" type="number" inputMode="numeric" min={0} required />
          </div>
          <Field id="basePrice" name="basePrice" label="Price per night (Rs)" type="number" inputMode="numeric" min={1} required />
          {alert}
          <button type="submit" disabled={busy} className={btn}>{busy ? "Saving..." : "Save and add a photo"}</button>
        </form>
      )}
      {step === "photo" && (
        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-semibold">Show guests the place</h1>
          <p className="text-sm text-muted-foreground">Pick a photo from your phone or take one now. You can add up to 12 later.</p>
          <PhotoPicker propertyId={propertyId} label="Choose a photo" onUploaded={() => { setError(null); setStep("live"); }} />
          <details>
            <summary className="cursor-pointer py-2 text-center text-sm underline">Add a photo link instead</summary>
            <form onSubmit={(e) => void addPhoto(e)} className="mt-2 flex flex-col gap-4">
              <Field id="url" name="url" label="Photo link" type="url" placeholder="https://" hint="Paste the web address of a photo you own." required />
              {alert}
              <button type="submit" disabled={busy} className={btn}>{busy ? "Adding..." : "Add link"}</button>
            </form>
          </details>
          <button type="button" onClick={() => { setError(null); setStep("live"); }} className="text-sm underline">Skip the photo</button>
        </div>
      )}
      {step === "live" && (
        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-semibold">Ready for guests?</h1>
          <p className="text-sm text-muted-foreground">Making it live puts the property on your booking site, where anyone with the link can see it.</p>
          {alert}
          {awaitingPayment ? (
            <>
              <p role="status" className="rounded-lg border border-border bg-card p-3 text-sm">Your property is saved as a draft. It can go live once we have your payment.</p>
              <Link href="/admin/billing" className={btn}>Ask to pay</Link>
            </>
          ) : (
            <button type="button" onClick={() => void goLive()} disabled={busy} className={btn}>{busy ? "Publishing..." : "Make it live"}</button>
          )}
          {skip}
        </div>
      )}
      {step === "done" && (
        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-semibold">{businessName} is live</h1>
          <p className="break-all rounded-lg border border-border bg-card p-3 font-medium">{siteUrl}</p>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={siteUrl} label="Copy link" />
            <a className={btn} href={`https://wa.me/?text=${encodeURIComponent(`Book ${businessName} directly: ${siteUrl}`)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
          </div>
          <Link href="/admin/integrations" className={btn}>Next: connect your booking inbox</Link>
          <Link href="/admin" className="text-center text-sm underline">Go to Today</Link>
        </div>
      )}
      {(step === "property" || step === "photo") && skip}
    </div>
  );
}
