"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/ui/field";
import { CopyButton } from "../share/copy-button";

const PROVIDERS = { "imap.gmail.com": "Gmail or Google Workspace", "imap.zoho.in": "Zoho Mail", "imap.mail.yahoo.com": "Yahoo Mail", other: "Another provider" } as const;
const SITES = [["AIRBNB", "Airbnb"], ["BOOKING_COM", "Booking.com"], ["AGODA", "Agoda"], ["OTHER", "Another site"]] as const;
const control = "h-11 rounded-lg border border-input bg-card px-3 text-base";
const primary = "inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50";
const secondary = "inline-flex h-11 items-center justify-center rounded-lg border border-border px-3 text-sm font-medium";

type Message = { ok: boolean; text: string } | null;

function useSend() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  async function send(url: string, method: string, body: unknown, done: string) {
    setBusy(true);
    setMessage(null);
    const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.ok) {
      setMessage({ ok: true, text: done });
      router.refresh();
      return data;
    }
    setMessage({ ok: false, text: res?.status === 429 ? "Wait a minute and try again." : data?.message ?? "That did not work. Check the details." });
    return null;
  }
  const note = message && <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "" : "text-destructive"}`}>{message.text}</p>;
  return { busy, send, note };
}

export function MailboxForm({ connected }: { connected: boolean }) {
  const { busy, send, note } = useSend();
  const [host, setHost] = useState<string>("imap.gmail.com");

  async function connect(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const f = new FormData(form);
    const ok = await send("/api/integrations/mailbox", "POST", {
      email: f.get("email"), password: f.get("password"), imapSecure: true,
      imapHost: host === "other" ? f.get("imapHost") : host,
      imapPort: host === "other" ? Number(f.get("imapPort")) : 993,
    }, "Connected. New booking emails will appear on your calendar.");
    if (ok) form.reset();
  }

  if (connected) {
    return (
      <div className="mt-3 flex flex-col items-start gap-2">
        <button type="button" disabled={busy} className={secondary} onClick={() => { if (window.confirm("Stop reading this inbox? The saved password is erased.")) void send("/api/integrations/mailbox", "DELETE", null, "Disconnected."); }}>Disconnect inbox</button>
        {note}
      </div>
    );
  }
  return (
    <form onSubmit={(e) => void connect(e)} className="mt-3 flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium">Email provider
        <select value={host} onChange={(e) => setHost(e.target.value)} className={control}>
          {Object.entries(PROVIDERS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {host === "other" && (
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <Field id="imapHost" name="imapHost" label="IMAP server" required />
          <Field id="imapPort" name="imapPort" label="Port" type="number" defaultValue={993} required />
        </div>
      )}
      <Field id="email" name="email" label="Email that gets your booking confirmations" type="email" required />
      <Field id="password" name="password" label="App password" type="password" autoComplete="off" required hint="A separate password your email account creates for apps. Not your normal password." />
      <a href="/help#inbox" target="_blank" className="text-sm underline">How to create an app password</a>
      <button type="submit" disabled={busy} className={primary}>{busy ? "Testing the login..." : "Connect inbox"}</button>
      {note}
    </form>
  );
}

export function FeedActions({ id }: { id: string }) {
  const { busy, send, note } = useSend();
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <button type="button" disabled={busy} className={secondary} onClick={() => void send(`/api/integrations/feeds/${id}`, "POST", { action: "sync" }, "Checked.")}>Check now</button>
      <button type="button" disabled={busy} className={secondary} onClick={() => { if (window.confirm("Remove this calendar link?")) void send(`/api/integrations/feeds/${id}`, "DELETE", null, "Removed."); }}>Remove</button>
      {note}
    </div>
  );
}

export function CalendarLinkForms({ units }: { units: { id: string; label: string }[] }) {
  const add = useSend();
  const out = useSend();
  const [link, setLink] = useState("");

  async function addFeed(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await add.send("/api/integrations/feeds", "POST", Object.fromEntries(new FormData(form)), "Saved. Its dates will appear shortly.")) form.reset();
  }

  async function createLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setLink("");
    const data = await out.send("/api/integrations/export", "POST", body, "Copy this link now. Making a new one replaces the old one.");
    if (data?.path) setLink(`${window.location.origin}${data.path}`);
  }

  if (units.length === 0) return <p className="mt-2 text-sm">Add a property first, then connect its calendars.</p>;
  const pickers = (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm font-medium">Property
        <select name="unitId" className={control}>{units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">Other site
        <select name="source" className={control}>{SITES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </label>
    </div>
  );
  return (
    <div className="mt-4 flex flex-col gap-6 border-t border-border pt-4">
      <form onSubmit={(e) => void addFeed(e)} className="flex flex-col gap-3">
        <h3 className="font-semibold">1. Bring their dates into Occupi</h3>
        {pickers}
        <Field id="url" name="url" label="Their calendar export link (iCal)" type="url" required />
        <button type="submit" disabled={add.busy} className={primary}>Save calendar link</button>
        {add.note}
      </form>
      <form onSubmit={(e) => void createLink(e)} className="flex flex-col gap-3">
        <h3 className="font-semibold">2. Send your dates to them</h3>
        {pickers}
        <button type="submit" disabled={out.busy} className={primary}>Create my link</button>
        {out.note}
        {link && <div className="flex flex-col items-start gap-2"><p className="break-all rounded-lg bg-muted p-3 text-sm">{link}</p><CopyButton text={link} label="Copy link" /></div>}
      </form>
    </div>
  );
}
