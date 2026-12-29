"use client";

import { useState } from "react";
import { shrinkPhoto } from "@/lib/property/shrink-photo";

/** Sends one photo; returns a message for the host when it fails. */
async function upload(propertyId: string, file: File): Promise<string | null> {
  const photo = await shrinkPhoto(file).catch(() => null);
  if (!photo) return "This photo could not be read. Try a JPEG or PNG.";
  const res = await fetch(`/api/properties/${propertyId}/photos`, { method: "POST", headers: { "content-type": photo.type }, body: photo }).catch(() => null);
  if (res?.ok) return null;
  const body = await res?.json().catch(() => null);
  return body?.message ?? "Could not add the photo. Check your connection and try again.";
}

/** Opens the phone's gallery or camera and uploads what the host picks. */
export function PhotoPicker({ propertyId, multiple = false, label, onUploaded }: { propertyId: string; multiple?: boolean; label: string; onUploaded: () => void }) {
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  async function pick(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    input.value = ""; // so the same photo can be picked again after an error
    if (!files.length) return;
    setError("");
    let added = 0;
    for (const file of files) {
      setProgress(files.length > 1 ? `Adding photo ${added + 1} of ${files.length}...` : "Adding photo...");
      const failure = await upload(propertyId, file);
      if (failure) {
        setError(failure);
        break;
      }
      added++;
    }
    setProgress("");
    if (added) onUploaded();
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="inline-flex h-11 cursor-pointer items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 has-disabled:opacity-50">
        {progress || label}
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} disabled={Boolean(progress)} onChange={(e) => void pick(e.currentTarget)} className="sr-only" />
      </label>
      <p role="status" className="sr-only">{progress}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
