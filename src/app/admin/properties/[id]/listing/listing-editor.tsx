"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, TextAreaField } from "@/components/ui/field";
import { shrinkImage } from "@/lib/storage/shrink-image";

type Photo = { id: string; url: string; alt: string };
type Basics = {
  name: string; description: string; city: string; state: string; addressLine: string;
  basePrice: number; cleaningFee: number; maxGuests: number; bedrooms: number; beds: number; bathrooms: number;
};
const NUMBERS = ["basePrice", "cleaningFee", "maxGuests", "bedrooms", "beds", "bathrooms"] as const;

export function ListingEditor({ propertyId, status, basics, photos, tagline, uploads = false }: { uploads?: boolean; propertyId: string; status: "DRAFT" | "ACTIVE" | "ARCHIVED"; basics: Basics; photos: Photo[]; tagline: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function addPhoto(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const f = new FormData(form);
    const res = await fetch(`/api/properties/${propertyId}/photos`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: f.get("url"), alt: f.get("alt") }) });
    setMessage(res.ok ? "Photo added." : "Could not add the photo. Use an https link; up to 12 photos.");
    if (res.ok) {
      form.reset();
      router.refresh();
    }
  }
  async function upload(files: File[]) {
    setBusy(true);
    let added = 0;
    let problem = "";
    for (const file of files) {
      setMessage(`Uploading ${added + 1} of ${files.length}`);
      const form = new FormData();
      form.set("photo", await shrinkImage(file, 2000), "photo.jpg");
      const res = await fetch(`/api/properties/${propertyId}/photos/upload`, { method: "POST", body: form }).catch(() => null);
      if (!res?.ok) {
        const data = (await res?.json().catch(() => null)) as { message?: string } | null;
        problem = data?.message ?? "A photo did not upload. Please try again.";
        break;
      }
      added++;
    }
    setBusy(false);
    setMessage(problem || (added === 1 ? "Photo added." : `${added} photos added.`));
    if (added) router.refresh();
  }
  async function removePhoto(id: string) {
    const res = await fetch(`/api/properties/${propertyId}/photos/${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }
  async function move(index: number, delta: number) {
    const order = photos.map((p) => p.id);
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    const res = await fetch(`/api/properties/${propertyId}/photos`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ order }) });
    if (res.ok) router.refresh();
  }
  async function patch(body: unknown, done: string, failed: string) {
    setBusy(true);
    const res = await fetch(`/api/properties/${propertyId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    setMessage(res.ok ? done : failed);
    if (res.ok) router.refresh();
  }
  async function saveBasics(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body: Record<string, FormDataEntryValue | number> = Object.fromEntries(new FormData(event.currentTarget));
    for (const k of NUMBERS) body[k] = Number(body[k]);
    await patch(body, "Saved.", "Could not save. Check the name, city, state and numbers.");
  }
  async function putLive() {
    setBusy(true);
    const res = await fetch(`/api/properties/${propertyId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "ACTIVE" }) }).catch(() => null);
    setBusy(false);
    setMessage(res?.ok ? "Your home is live. Guests can see it now." : res?.status === 402 ? "This home needs to be paid for before it can go live. See Billing." : "Could not put it live. Try again.");
    if (res?.ok) router.refresh();
  }
  async function takeOffSite() {
    if (!confirm("Take this home off your booking site? Guests will not see it, and you cannot add bookings until it is live again.")) return;
    await patch({ status: "DRAFT" }, "Taken off your site.", "Could not do that. Try again.");
  }
  return (
    <div className="grid items-start gap-6">
      {status === "DRAFT" && (
        <div className="panel flex flex-wrap items-center justify-between gap-4 p-4">
          <p className="max-w-md"><strong>Guests cannot see this home yet.</strong> Check the price and add photos, then put it live.</p>
          <button type="button" disabled={busy} onClick={() => void putLive()} className="btn btn-primary">{busy ? "Saving..." : "Put live"}</button>
        </div>
      )}
      <section className="panel p-4" aria-labelledby="photos-title">
        <h2 id="photos-title">Photos ({photos.length} of 12)</h2>
        <p className="mt-1 text-muted-foreground">The first photo is the cover. {uploads ? "Upload from your phone or computer, or paste a link." : "Paste links that start with https."}</p>
        {uploads && (
          <label className="btn btn-primary mt-4 cursor-pointer">
            {busy ? "Please wait" : "Upload photos"}
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={busy} onChange={(e) => {
              const files = e.target.files;
              if (files?.length) void upload(Array.from(files));
              e.target.value = "";
            }} />
          </label>
        )}
        {photos.length > 0 && (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {photos.map((p, i) => (
              <li key={p.id} className="overflow-hidden rounded-xl border border-border">
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={p.alt} className="aspect-[4/3] w-full bg-muted object-cover" />
                  {i === 0 && <span className="absolute top-2 left-2 rounded-md bg-marigold px-2 py-1 text-xs font-bold text-ink">Cover</span>}
                </div>
                <div className="flex items-center gap-1 p-2">
                  <span className="min-w-0 flex-1 truncate px-1 text-sm">{p.alt || "No description"}</span>
                  <button type="button" onClick={() => void move(i, -1)} disabled={i === 0} className="btn btn-secondary btn-sm" aria-label={`Move photo ${i + 1} earlier`}><ArrowUp className="size-4" aria-hidden /></button>
                  <button type="button" onClick={() => void move(i, 1)} disabled={i === photos.length - 1} className="btn btn-secondary btn-sm" aria-label={`Move photo ${i + 1} later`}><ArrowDown className="size-4" aria-hidden /></button>
                  <button type="button" onClick={() => void removePhoto(p.id)} className="btn btn-danger btn-sm">Remove</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={(e) => void addPhoto(e)} className="mt-4 grid gap-4 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
          <Field id="photo-url" name="url" label="Photo link" required type="url" placeholder="https://" />
          <Field id="photo-alt" name="alt" label="What it shows (optional)" maxLength={120} />
          <button type="submit" className="btn btn-secondary">Add photo</button>
        </form>
      </section>

      <form onSubmit={(e) => void saveBasics(e)} className="panel grid grid-cols-2 gap-4 p-6 sm:grid-cols-4 sm:p-6">
        <h2 className="col-span-2 sm:col-span-4">Price and basics</h2>
        <Field id="e-name" name="name" label="Name of the home" defaultValue={basics.name} required className="col-span-2 sm:col-span-4" />
        <Field id="e-tagline" name="tagline" label="Tagline" hint="One line under the name." defaultValue={tagline} maxLength={120} className="col-span-2 sm:col-span-4" />
        <Field id="e-price" name="basePrice" label="Price per night (₹)" type="number" min={0} step="any" defaultValue={basics.basePrice} required className="col-span-1 sm:col-span-2" />
        <Field id="e-cleaning" name="cleaningFee" label="Cleaning fee (₹)" type="number" min={0} step="any" defaultValue={basics.cleaningFee} required className="col-span-1 sm:col-span-2" />
        <Field id="e-guests" name="maxGuests" label="Sleeps" type="number" min={1} defaultValue={basics.maxGuests} required />
        <Field id="e-bedrooms" name="bedrooms" label="Bedrooms" type="number" min={0} defaultValue={basics.bedrooms} required />
        <Field id="e-beds" name="beds" label="Beds" type="number" min={0} defaultValue={basics.beds} required />
        <Field id="e-baths" name="bathrooms" label="Bathrooms" type="number" min={0} defaultValue={basics.bathrooms} required />
        <Field id="e-city" name="city" label="City" defaultValue={basics.city} required className="col-span-1 sm:col-span-2" />
        <Field id="e-state" name="state" label="State" defaultValue={basics.state} required className="col-span-1 sm:col-span-2" />
        <Field id="e-address" name="addressLine" label="Address" hint="Not shown on your booking site." defaultValue={basics.addressLine} className="col-span-2 sm:col-span-4" />
        <div className="col-span-2 sm:col-span-4">
          <TextAreaField id="e-description" name="description" label="Description" rows={5} defaultValue={basics.description} />
        </div>
        <div className="col-span-2 flex flex-wrap items-center gap-4 sm:col-span-4">
          <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Saving..." : "Save"}</button>
          {status === "ACTIVE" && <button type="button" onClick={() => void takeOffSite()} className="btn btn-secondary">Take off my site</button>}
        </div>
      </form>

      {message && <p role="status" className="sticky bottom-24 self-start rounded-xl bg-ink px-4 py-2 font-medium text-white lg:bottom-4">{message}</p>}
    </div>
  );
}
