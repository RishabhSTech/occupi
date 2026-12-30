"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, SelectField } from "@/components/ui/field";

const SITES = [
  { value: "AIRBNB", label: "Airbnb" },
  { value: "BOOKING_COM", label: "Booking.com" },
  { value: "AGODA", label: "Agoda" },
  { value: "OTHER", label: "Another site" },
];

const send = (url: string, method: string, body?: unknown) =>
  fetch(url, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined }).catch(() => null);

async function reason(res: Response | null, fallback: string) {
  if (!res) return "No connection. Try again.";
  const data = await res.json().catch(() => null);
  if (res.status === 403) return "Your role cannot do this.";
  return data?.message ?? fallback;
}

function Problem({ text }: { text: string | null }) {
  return text ? <p role="alert" className="font-medium text-destructive sm:col-span-full">{text}</p> : null;
}

export function MailboxForm() {
  const router = useRouter();
  const [host, setHost] = useState("imap.gmail.com");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function connect(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const f = new FormData(event.currentTarget);
    const port = Number(f.get("imapPort"));
    const res = await send("/api/integrations/mailbox", "POST", { email: f.get("email"), imapHost: host, imapPort: port, imapSecure: port === 993, password: f.get("password") });
    setBusy(false);
    if (res?.ok) return router.refresh();
    setError(await reason(res, "Could not sign in to that inbox. Check the address, server and app password."));
  }

  return (
    <form onSubmit={connect} className="mt-4 grid gap-4 sm:grid-cols-2">
      <Field id="mail-email" name="email" type="email" label="Email address" required autoComplete="off" />
      <Field id="mail-password" name="password" type="password" label="App password" required autoComplete="new-password" hint="Not your normal email password." />
      <Field id="mail-host" name="imapHost" label="IMAP server" required value={host} onChange={(e) => setHost(e.target.value)} />
      <Field id="mail-port" name="imapPort" type="number" label="Port" required defaultValue={993} min={1} max={65535} />
      <Problem text={error} />
      <div className="sm:col-span-2">
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Checking the login..." : "Connect inbox"}</button>
      </div>
    </form>
  );
}

export function DisconnectButton() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function disconnect() {
    if (!confirm("Disconnect this inbox? New booking emails will not be imported.")) return;
    const res = await send("/api/integrations/mailbox", "DELETE");
    if (res?.ok) return router.refresh();
    setError(await reason(res, "Could not disconnect. Try again."));
  }
  return (
    <div className="mt-4">
      <button type="button" onClick={() => void disconnect()} className="btn btn-danger">Disconnect</button>
      <Problem text={error} />
    </div>
  );
}

export function FeedForm({ units }: { units: { id: string; name: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = event.currentTarget;
    const f = new FormData(form);
    const res = await send("/api/integrations/feeds", "POST", { unitId: f.get("unitId"), source: f.get("source"), url: f.get("url") });
    setBusy(false);
    if (res?.ok) {
      form.reset();
      return router.refresh();
    }
    setError(await reason(res, "Could not add that calendar. Paste the https link the site gave you."));
  }

  return (
    <form onSubmit={add} className="mt-4 grid gap-4 sm:grid-cols-2">
      <SelectField id="feed-unit" name="unitId" label="Home or room">
        {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
      </SelectField>
      <SelectField id="feed-source" name="source" label="Site">
        {SITES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </SelectField>
      <Field id="feed-url" name="url" type="url" label="Calendar link from that site" placeholder="https://" required className="sm:col-span-2" />
      <Problem text={error} />
      <div className="sm:col-span-2">
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Adding..." : "Add calendar"}</button>
      </div>
    </form>
  );
}

export function FeedActions({ id }: { id: string }) {
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function sync() {
    setBusy(true);
    setNote(null);
    const res = await send(`/api/integrations/feeds/${id}`, "POST", { action: "sync" });
    setBusy(false);
    if (res?.ok) return router.refresh();
    setNote(res?.status === 429 ? "Read it less than a minute ago." : await reason(res, "Could not read it."));
  }
  async function remove() {
    if (!confirm("Remove this calendar? Nights it blocked will open again.")) return;
    const res = await send(`/api/integrations/feeds/${id}`, "DELETE");
    if (res?.ok) return router.refresh();
    setNote(await reason(res, "Could not remove it."));
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={busy} onClick={() => void sync()} className="btn btn-secondary btn-sm">{busy ? "Reading..." : "Read now"}</button>
      <button type="button" onClick={() => void remove()} className="btn btn-danger btn-sm">Remove</button>
      {note && <p role="status" className="w-full text-sm font-medium">{note}</p>}
    </div>
  );
}

export function ExportLinks({ units, links }: { units: { id: string; name: string }[]; links: { unitId: string; source: string; url: string }[] }) {
  const router = useRouter();
  const [unitId, setUnitId] = useState(units[0].id);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function create(source: string) {
    setError(null);
    const res = await send("/api/integrations/export", "POST", { unitId, source });
    if (res?.ok) return router.refresh();
    setError(await reason(res, "Could not create the link."));
  }
  async function copy(url: string, source: string) {
    await navigator.clipboard.writeText(url);
    setCopied(source);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <div className="mt-4">
      <SelectField id="export-unit" label="Home or room" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
        {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
      </SelectField>
      <ul className="mt-4 divide-y divide-border">
        {SITES.map((s) => {
          const link = links.find((l) => l.unitId === unitId && l.source === s.value);
          return (
            <li key={s.value} className="flex flex-wrap items-center justify-between gap-4 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">For {s.value === "OTHER" ? "another site" : s.label}</p>
                <p className="truncate text-sm text-muted-foreground">{link ? link.url : "No link yet"}</p>
              </div>
              {link ? (
                <button type="button" onClick={() => void copy(link.url, s.value)} className="btn btn-secondary btn-sm">{copied === s.value ? "Copied" : "Copy link"}</button>
              ) : (
                <button type="button" onClick={() => void create(s.value)} className="btn btn-secondary btn-sm">Create link</button>
              )}
            </li>
          );
        })}
      </ul>
      <Problem text={error} />
    </div>
  );
}
