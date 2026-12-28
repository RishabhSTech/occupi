"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, SelectField } from "@/components/ui/field";

export function BlockForm({ properties }: { properties: { id: string; name: string }[] }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(method: "POST" | "DELETE", form: HTMLFormElement) {
    if (!form.reportValidity()) return;
    setMessage(null);
    setBusy(true);
    const f = new FormData(form);
    const res = await fetch("/api/blocks", {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ propertyId: f.get("propertyId"), from: f.get("from"), to: f.get("to"), reason: f.get("reason") || "Blocked" }),
    });
    setBusy(false);
    if (res.ok) {
      setMessage({ ok: true, text: method === "POST" ? "Nights blocked." : "Nights opened again." });
      return router.refresh();
    }
    setMessage({ ok: false, text: res.status === 409 ? "Some of those nights are already taken." : res.status === 403 ? "Your role cannot do this." : "Check the dates. The end date is the day after the last night." });
  }

  return (
    <form className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => { e.preventDefault(); void send("POST", e.currentTarget); }}>
      <SelectField id="block-property" name="propertyId" label="Home">
        {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </SelectField>
      <Field id="block-from" name="from" type="date" label="First night" required />
      <Field id="block-to" name="to" type="date" label="Open again on" required />
      <Field id="block-reason" name="reason" label="Reason (optional)" maxLength={80} />
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-4">
        <button type="submit" disabled={busy} className="btn btn-primary">Block nights</button>
        <button type="button" disabled={busy} className="btn btn-secondary" onClick={(e) => void send("DELETE", e.currentTarget.form!)}>Unblock</button>
        {message && <p role={message.ok ? "status" : "alert"} className={message.ok ? "font-medium text-primary" : "font-medium text-destructive"}>{message.text}</p>}
      </div>
    </form>
  );
}
