"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";

const ROLES: Record<string, string> = { OWNER: "Owner", MANAGER: "Manager: everything but team", STAFF: "Staff: calendar and bookings", OWNER_PORTAL: "Property owner: view only" };
const control = "h-11 rounded-lg border border-input bg-card px-3 text-base";

export function TeamManager({ members }: { members: { id: string; email: string; role: string }[] }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    const body = Object.fromEntries(new FormData(form));
    const res = await fetch("/api/members", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      form.reset();
      setMessage({ ok: true, text: `Added. Ask them to sign in with ${body.email}.` });
      return router.refresh();
    }
    const data = await res?.json().catch(() => ({}));
    setMessage({ ok: false, text: res?.status === 402 ? (data?.limit === "ownerPortal" ? "The property owner view is part of Pro." : "Your plan has no more team places.") : data?.message ?? "Could not add them." });
  }

  async function remove(id: string, email: string) {
    if (!window.confirm(`Remove ${email}? They lose access right away.`)) return;
    const res = await fetch(`/api/members/${id}`, { method: "DELETE" }).catch(() => null);
    setMessage(res?.ok ? { ok: true, text: "Removed." } : { ok: false, text: "Could not remove them." });
    if (res?.ok) router.refresh();
  }

  return (
    <>
      <Card>
        <CardTitle>People</CardTitle>
        <ul className="mt-2 divide-y divide-border text-sm">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><span className="block break-all font-medium">{m.email}</span><span className="text-muted-foreground">{ROLES[m.role]}</span></span>
              {m.role !== "OWNER" && <button type="button" onClick={() => void remove(m.id, m.email)} className="min-h-11 rounded-lg border border-border px-3">Remove</button>}
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardTitle>Add someone</CardTitle>
        <form onSubmit={(e) => void add(e)} className="mt-3 flex flex-col gap-3">
          <Field id="email" name="email" label="Their email" type="email" required />
          <label className="flex flex-col gap-1 text-sm font-medium">Role
            <select name="role" defaultValue="STAFF" className={control}>
              {(["STAFF", "MANAGER", "OWNER_PORTAL"] as const).map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}
            </select>
          </label>
          <button type="submit" disabled={busy} className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Adding..." : "Add to team"}</button>
        </form>
        {message && <p role={message.ok ? "status" : "alert"} className={`mt-2 text-sm ${message.ok ? "" : "text-destructive"}`}>{message.text}</p>}
      </Card>
    </>
  );
}
