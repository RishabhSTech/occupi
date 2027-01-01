"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/bo/components/ui/button";

const field = "h-10 w-full rounded-lg border border-input px-4 text-sm";

const FIELDS = [
  { key: "anthropic_api_key", label: "Anthropic (AI) key", hint: "Reads booking emails. Starts with sk-ant-.", secret: true, group: "ai" },
  { key: "storage_endpoint", label: "Storage address", hint: "Supabase: Storage, S3 connection, Endpoint.", secret: false, group: "storage" },
  { key: "storage_region", label: "Storage region", hint: "Shown next to the endpoint.", secret: false, group: "storage" },
  { key: "storage_access_key", label: "Storage access key ID", hint: "Supabase: Storage, S3 access keys, New access key.", secret: true, group: "storage" },
  { key: "storage_secret_key", label: "Storage secret access key", hint: "Shown once, when you make the access key.", secret: true, group: "storage" },
] as const;

/** Keys typed by the platform admin. A saved value is never shown again; leaving a box empty keeps it. */
export function KeysForm({ sample }: { sample: boolean }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const filled = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim()));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (sample) return void toast.error("You are looking at sample data. Switch it off to save keys.");
    setBusy(true);
    const res = await fetch("/api/platform/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(filled) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const data = (await res?.json().catch(() => null)) as { message?: string } | null;
      return void toast.error(data?.message ?? "Nothing was saved. Please try again.");
    }
    setValues({});
    toast.success("Saved");
    router.refresh();
  }

  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
      {FIELDS.map((f) => (
        <label key={f.key} className={f.group === "ai" ? "block sm:col-span-2" : "block"}>
          <span className="block text-sm font-semibold">{f.label}</span>
          <input
            className={`${field} mt-2`}
            type={f.secret ? "password" : "text"}
            autoComplete="off"
            value={values[f.key] ?? ""}
            onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
          />
          <span className="mt-1 block text-xs text-muted-foreground">{f.hint}</span>
        </label>
      ))}
      <div className="sm:col-span-2">
        <Button type="submit" disabled={busy || Object.keys(filled).length === 0}>{busy ? "Saving" : "Save keys"}</Button>
      </div>
    </form>
  );
}
