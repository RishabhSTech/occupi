"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ID_TYPE_LABELS, ID_TYPES, MAX_PHOTO_BYTES } from "@/lib/checkin/ids";
import type { CheckinGuest } from "@/lib/checkin/service";

const field = "mt-2 h-12 w-full rounded-lg border border-neutral-300 bg-white px-4 text-base";
const primary = "rounded-lg bg-neutral-900 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50";
const secondary = "rounded-lg border border-neutral-300 bg-white px-5 py-3 text-sm font-semibold text-neutral-900";

/** Phone photos are often 4 to 8 MB. A 1600px JPEG keeps the text on an ID sharp and uploads quickly. */
async function shrink(file: File): Promise<Blob> {
  if (file.type === "application/pdf") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

async function message(res: Response | null) {
  const data = (await res?.json().catch(() => null)) as { message?: string } | null;
  return data?.message ?? "That did not go through. Please try again.";
}

function IdForm({ token, target, initial, needsDetails, photos, submitLabel, onDone, onCancel }: {
  token: string; target?: string; initial?: CheckinGuest; needsDetails: boolean; photos: boolean; submitLabel: string; onDone: () => void; onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [idType, setIdType] = useState<string>(initial?.idType ?? "");
  const [idNumber, setIdNumber] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData();
    if (target) form.set("target", target);
    form.set("name", name);
    form.set("idType", idType);
    form.set("idNumber", idNumber);
    if (file) {
      const blob = await shrink(file);
      if (blob.size > MAX_PHOTO_BYTES) {
        setBusy(false);
        return setError("That file is over 4 MB. Send a smaller photo.");
      }
      form.set("photo", blob, "id");
    }
    const res = await fetch(`/api/public/checkin/${token}`, { method: "POST", body: form }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(await message(res));
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5">
      <label className="block text-sm font-semibold">
        Full name as on the ID{needsDetails ? "" : " (optional)"}
        <input className={field} value={name} onChange={(e) => setName(e.target.value)} required={needsDetails} maxLength={120} autoComplete="name" />
      </label>
      {needsDetails && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            ID type
            <select className={field} value={idType} onChange={(e) => setIdType(e.target.value)} required>
              <option value="">Choose</option>
              {ID_TYPES.map((t) => <option key={t} value={t}>{ID_TYPE_LABELS[t]}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            ID number
            <input className={field} value={idNumber} onChange={(e) => setIdNumber(e.target.value)} placeholder={initial?.maskedNumber ? `${initial.maskedNumber} on file` : ""} required={!initial?.maskedNumber} autoComplete="off" />
          </label>
        </div>
      )}
      {photos && (
        <label className="block text-sm font-semibold">
          Photo of the ID{needsDetails ? " (optional)" : ""}
          <input className="mt-2 block w-full text-sm" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required={!needsDetails && !initial?.hasPhoto} />
          <span className="mt-1 block text-xs font-normal text-neutral-500">For Aadhaar, a masked copy is enough.</span>
        </label>
      )}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={busy} className={primary}>{busy ? "Sending" : submitLabel}</button>
        {onCancel && <button type="button" onClick={onCancel} className={secondary}>Cancel</button>}
      </div>
    </form>
  );
}

function GuestLine({ guest, you, onChange, onRemove }: { guest: CheckinGuest; you?: boolean; onChange: () => void; onRemove?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{guest.name}{you ? " (you)" : ""}</p>
        <p className="text-sm text-neutral-500">
          {[guest.idType ? `${ID_TYPE_LABELS[guest.idType]} ${guest.maskedNumber}`.trim() : "", guest.hasPhoto ? "photo added" : ""].filter(Boolean).join(", ") || "ID added"}
        </p>
      </div>
      <button type="button" onClick={onChange} className="text-sm font-semibold underline">Change</button>
      {onRemove && <button type="button" onClick={onRemove} className="text-sm font-semibold text-red-700 underline">Remove</button>}
    </div>
  );
}

/** The booker's check-in: their own ID, then one per other adult, here or from each person's phone. */
export function BookerCheckin({ token, adults, photos, guests, groupUrl }: { token: string; adults: number; photos: boolean; guests: CheckinGuest[]; groupUrl: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState("");
  const [copied, setCopied] = useState(false);
  const booker = guests.find((g) => g.isPrimary);
  const others = guests.filter((g) => !g.isPrimary);
  const left = Math.max(0, adults - 1 - others.length);
  const done = () => {
    setEditing("");
    router.refresh();
  };

  async function remove(guest: CheckinGuest) {
    if (!window.confirm(`Remove ${guest.name}?`)) return;
    await fetch(`/api/public/checkin/${token}?guest=${encodeURIComponent(guest.id)}`, { method: "DELETE" }).catch(() => null);
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Your ID</h2>
        {!booker?.done || editing === "booker" ? (
          <IdForm token={token} target="booker" initial={booker} needsDetails photos={photos} submitLabel="Save my ID" onDone={done} onCancel={booker?.done ? () => setEditing("") : undefined} />
        ) : (
          <GuestLine guest={booker} you onChange={() => setEditing("booker")} />
        )}
      </section>

      {adults > 1 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Other adults ({others.length} of {adults - 1})</h2>
          {others.map((g) =>
            editing === g.id ? (
              <IdForm key={g.id} token={token} target={g.id} initial={g} needsDetails={!photos} photos={photos} submitLabel="Save" onDone={done} onCancel={() => setEditing("")} />
            ) : (
              <GuestLine key={g.id} guest={g} onChange={() => setEditing(g.id)} onRemove={() => remove(g)} />
            ),
          )}
          {left > 0 && (
            <>
              <div className="rounded-2xl border border-dashed border-neutral-300 p-4 text-sm">
                <p>They can add their own ID from their phone. Send them this link.</p>
                <button type="button" className={`${secondary} mt-3`} onClick={() => navigator.clipboard.writeText(groupUrl).then(() => setCopied(true))}>
                  {copied ? "Link copied" : "Copy group link"}
                </button>
              </div>
              {editing === "new" ? (
                <IdForm token={token} needsDetails={!photos} photos={photos} submitLabel="Add" onDone={done} onCancel={() => setEditing("")} />
              ) : (
                <button type="button" className={`${secondary} w-full`} onClick={() => setEditing("new")}>Add another adult here ({left} to go)</button>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}

/** The group link: one person adds their own ID and sees nobody else's. */
export function GroupCheckin({ token, photos }: { token: string; photos: boolean }) {
  const [sent, setSent] = useState(false);
  if (sent) return <p className="rounded-2xl border border-neutral-200 bg-white p-6 text-center font-semibold">Thank you. Your ID is with your host.</p>;
  return <IdForm token={token} needsDetails={!photos} photos={photos} submitLabel="Send my ID" onDone={() => setSent(true)} />;
}
