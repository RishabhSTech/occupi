"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, SelectField } from "@/components/ui/field";

const ROLES: Record<string, string> = { OWNER: "Owner", MANAGER: "Manager: everything but team", STAFF: "Staff: calendar and bookings", OWNER_PORTAL: "Property owner: view only" };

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
      setMessage({ ok: true, text: `Added. Ask them to press Get started and use ${body.email}.` });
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
      <section className="panel p-5 sm:p-6" aria-labelledby="people-title">
        <h2 id="people-title" className="text-xl">People</h2>
        <ul className="mt-3 divide-y divide-border">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span><span className="block break-all font-semibold">{m.email}</span><span className="text-muted-foreground">{ROLES[m.role]}</span></span>
              {m.role !== "OWNER" && <button type="button" onClick={() => void remove(m.id, m.email)} className="btn btn-danger btn-sm">Remove</button>}
            </li>
          ))}
        </ul>
      </section>
      <section className="panel p-5 sm:p-6" aria-labelledby="add-title">
        <h2 id="add-title" className="text-xl">Add someone</h2>
        <form onSubmit={(e) => void add(e)} className="mt-4 flex flex-col gap-4">
          <Field id="email" name="email" label="Their email" type="email" required />
          <SelectField id="role" name="role" label="Role" defaultValue="STAFF">
            {(["STAFF", "MANAGER", "OWNER_PORTAL"] as const).map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}
          </SelectField>
          <button type="submit" disabled={busy} className="btn btn-primary self-start">{busy ? "Adding..." : "Add to team"}</button>
        </form>
        {message && <p role={message.ok ? "status" : "alert"} className={`mt-3 font-medium ${message.ok ? "" : "text-destructive"}`}>{message.text}</p>}
      </section>
    </>
  );
}
