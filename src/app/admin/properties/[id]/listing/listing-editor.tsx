"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhotoPicker } from "@/components/property/photo-picker";
import { Field, TextAreaField } from "@/components/ui/field";

type Photo = { id: string; url: string; alt: string };
type Details = { tagline: string; amenities: string[]; houseRules: string; cancellationPolicy: string };

export function ListingEditor({ propertyId, photos, details }: { propertyId: string; photos: Photo[]; details: Details }) {
  const router = useRouter();
  const [message, setMessage] = useState("");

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
  async function saveDetails(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const amenities = String(f.get("amenities") ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
    const res = await fetch(`/api/properties/${propertyId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tagline: f.get("tagline"), amenities, houseRules: f.get("houseRules"), cancellationPolicy: f.get("cancellationPolicy") }),
    });
    setMessage(res.ok ? "Saved." : "Could not save. Check the lengths (tagline 120, amenities 40 of 40 characters).");
    if (res.ok) router.refresh();
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="panel p-5 sm:p-6" aria-labelledby="photos-title">
        <h2 id="photos-title" className="text-xl">Photos ({photos.length} of 12)</h2>
        <p className="mt-1 text-muted-foreground">The first photo is the cover. Add them from your phone or computer.</p>
        {photos.length > 0 && (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {photos.map((p, i) => (
              <li key={p.id} className="overflow-hidden rounded-xl border border-border">
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={p.alt} className="aspect-[4/3] w-full bg-muted object-cover" />
                  {i === 0 && <span className="absolute top-2 left-2 rounded-md bg-marigold px-2 py-0.5 text-xs font-bold text-ink">Cover</span>}
                </div>
                <div className="flex items-center gap-1 p-2">
                  <span className="min-w-0 flex-1 truncate px-1 text-sm">{p.alt || `Photo ${i + 1}`}</span>
                  <button type="button" onClick={() => void move(i, -1)} disabled={i === 0} className="btn btn-secondary btn-sm" aria-label={`Move photo ${i + 1} earlier`}><ArrowUp className="size-4" aria-hidden /></button>
                  <button type="button" onClick={() => void move(i, 1)} disabled={i === photos.length - 1} className="btn btn-secondary btn-sm" aria-label={`Move photo ${i + 1} later`}><ArrowDown className="size-4" aria-hidden /></button>
                  <button type="button" onClick={() => void removePhoto(p.id)} className="btn btn-danger btn-sm">Remove</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <PhotoPicker propertyId={propertyId} multiple label="Choose photos" onUploaded={() => { setMessage("Photo added."); router.refresh(); }} />
        </div>
        <details className="mt-3">
          <summary className="link inline-flex min-h-11 cursor-pointer items-center">Add a photo link instead</summary>
        <form onSubmit={(e) => void addPhoto(e)} className="mt-2 grid gap-3 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
          <Field id="photo-url" name="url" label="Photo link" required type="url" placeholder="https://" />
          <Field id="photo-alt" name="alt" label="What it shows (optional)" maxLength={120} />
          <button type="submit" className="btn btn-secondary">Add photo</button>
        </form>
        </details>
      </section>

      <form onSubmit={(e) => void saveDetails(e)} className="panel flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="text-xl">Listing details</h2>
        <Field id="tagline" name="tagline" label="Tagline" hint="One line under the name." defaultValue={details.tagline} maxLength={120} />
        <TextAreaField id="amenities" name="amenities" label="What the place offers" hint="One per line." rows={6} defaultValue={details.amenities.join("\n")} />
        <TextAreaField id="houseRules" name="houseRules" label="House rules" rows={4} defaultValue={details.houseRules} maxLength={2000} />
        <TextAreaField id="cancellationPolicy" name="cancellationPolicy" label="Cancellation policy" rows={4} defaultValue={details.cancellationPolicy} maxLength={2000} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-primary">Save details</button>
        </div>
      </form>
      {message && <p role="status" className="sticky bottom-24 self-start rounded-xl bg-ink px-4 py-2 font-medium text-white lg:bottom-4">{message}</p>}
    </div>
  );
}
