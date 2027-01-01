"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/ui/field";
import type { GstSettings } from "@/lib/billing/guest-invoice";

export function GstForm({ initial }: { initial: GstSettings }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const body = { legalName: String(f.get("legalName") ?? ""), gstin: String(f.get("gstin") ?? ""), gstAddress: String(f.get("gstAddress") ?? "") };
    setBusy(true);
    const res = await fetch("/api/gst", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { message?: string } | null;
    setBusy(false);
    setMessage(res?.ok ? "Saved." : (data?.message ?? "Could not save. Try again."));
    if (res?.ok) router.refresh();
  }

  return (
    <form onSubmit={(e) => void save(e)} className="mt-4 grid gap-4">
      <Field id="g-gstin" name="gstin" label="GSTIN" defaultValue={initial.gstin} maxLength={20} hint="Leave empty to stop adding GST." />
      <Field id="g-name" name="legalName" label="Legal business name" defaultValue={initial.legalName} maxLength={120} />
      <Field id="g-address" name="gstAddress" label="Registered address" defaultValue={initial.gstAddress} maxLength={300} />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Saving..." : "Save GST details"}</button>
        {message && <p role="status" className="font-medium">{message}</p>}
      </div>
    </form>
  );
}
