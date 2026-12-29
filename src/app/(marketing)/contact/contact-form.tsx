"use client";

import { useState } from "react";
import { PRIMARY_CTA } from "@/components/marketing/cta";
import { Field } from "@/components/ui/field";

export function ContactForm() {
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setState("busy");
    const body = Object.fromEntries(new FormData(event.currentTarget));
    const res = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (res?.ok) return setState("sent");
    setState("idle");
    setError(res?.status === 429 ? "Too many messages. Try again in an hour." : res?.status === 503 ? "Messages are not set up yet. Please try again later." : "Could not send. Check your email address and message.");
  }

  if (state === "sent") return <p role="status" className="rounded-xl bg-muted p-6 font-semibold">Message sent. We will reply by email.</p>;
  return (
    <form onSubmit={(e) => void send(e)} className="flex flex-col gap-4">
      <Field id="name" name="name" label="Your name" required maxLength={80} autoComplete="name" />
      <Field id="email" name="email" label="Email" type="email" required autoComplete="email" />
      <div className="flex flex-col gap-1">
        <label htmlFor="message" className="text-sm font-medium">Message</label>
        <textarea id="message" name="message" required minLength={10} maxLength={2000} rows={5} className="rounded-lg border border-input bg-card p-3 text-base" />
      </div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" />
      <button type="submit" disabled={state === "busy"} className={PRIMARY_CTA}>{state === "busy" ? "Sending..." : "Send message"}</button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}
