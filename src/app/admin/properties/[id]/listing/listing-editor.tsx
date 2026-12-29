"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhotoPicker } from "@/components/property/photo-picker";

type Photo = { id: string; url: string; alt: string };
type Details = { tagline: string; amenities: string[]; houseRules: string; cancellationPolicy: string };

export function ListingEditor({ propertyId, photos, details }: { propertyId: string; photos: Photo[]; details: Details }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const input = "rounded border px-2 py-1";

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
    <div className="mt-4 flex flex-col gap-6">
      <section>
        <h2 className="text-lg font-medium">Photos ({photos.length}/12)</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {photos.map((p, i) => (
            <li key={p.id} className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={p.alt} className="h-12 w-16 rounded object-cover" />
              <span className="flex-1 truncate">{p.alt || `Photo ${i + 1}`}</span>
              <button type="button" onClick={() => void move(i, -1)} className="rounded border px-2" aria-label="Move up">↑</button>
              <button type="button" onClick={() => void move(i, 1)} className="rounded border px-2" aria-label="Move down">↓</button>
              <button type="button" onClick={() => void removePhoto(p.id)} className="rounded border px-2">Remove</button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-col gap-3">
          <PhotoPicker propertyId={propertyId} multiple label="Choose photos" onUploaded={() => { setMessage(""); router.refresh(); }} />
          <details>
            <summary className="cursor-pointer py-2 text-sm underline">Add a photo link instead</summary>
            <form onSubmit={(e) => void addPhoto(e)} className="mt-2 flex flex-col gap-2">
              <input name="url" required type="url" placeholder="https://… link to a photo" aria-label="Photo link" className={input} />
              <input name="alt" maxLength={120} placeholder="Short description (optional)" aria-label="Short description" className={input} />
              <button type="submit" className="self-start rounded border px-3 py-1">Add link</button>
            </form>
          </details>
        </div>
      </section>

      <form onSubmit={(e) => void saveDetails(e)} className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Listing details</h2>
        <label className="flex flex-col">Tagline<input name="tagline" defaultValue={details.tagline} maxLength={120} className={input} /></label>
        <label className="flex flex-col">Amenities (one per line)<textarea name="amenities" rows={6} defaultValue={details.amenities.join("\n")} className={input} /></label>
        <label className="flex flex-col">House rules<textarea name="houseRules" rows={4} defaultValue={details.houseRules} maxLength={2000} className={input} /></label>
        <label className="flex flex-col">Cancellation policy<textarea name="cancellationPolicy" rows={4} defaultValue={details.cancellationPolicy} maxLength={2000} className={input} /></label>
        <button type="submit" className="self-start rounded border px-3 py-1">Save details</button>
      </form>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
