"use client";

import { useState } from "react";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";

export function ContactForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setState("sending");
    const body = Object.fromEntries(new FormData(event.currentTarget));
    const res = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (res?.ok) return setState("sent");
    setState("idle");
    setError(
      res?.status === 400 ? "Check your phone number (7 to 20 digits) and email address."
      : res?.status === 429 ? "That is a lot of requests. Try again in an hour."
      : "Your message did not go through. Try again in a minute.",
    );
  }

  if (state === "sent") {
    return (
      <div role="status" className="panel p-8">
        <h2 className="text-2xl">Got it</h2>
        <p className="mt-2 text-muted-foreground">We have your number and will call or message you. You can start a free account while you wait.</p>
      </div>
    );
  }
  return (
    <form onSubmit={send} className="panel flex flex-col gap-4 p-6 sm:p-8">
      <Field id="name" name="name" label="Your name" autoComplete="name" required maxLength={80} />
      <Field id="phone" name="phone" label="Phone or WhatsApp number" type="tel" autoComplete="tel" required maxLength={20} />
      <Field id="email" name="email" label="Email (optional)" type="email" autoComplete="email" maxLength={120} />
      <SelectField id="homes" name="homes" label="How many homes or rooms do you host?" defaultValue="1">
        <option>1</option>
        <option>2 to 4</option>
        <option>5 to 10</option>
        <option>More than 10</option>
      </SelectField>
      <TextAreaField id="message" name="message" label="What would you like to see? (optional)" rows={4} maxLength={1500} />
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {error && <p role="alert" className="font-medium text-destructive">{error}</p>}
      <button type="submit" disabled={state === "sending"} className="btn btn-primary btn-lg">
        {state === "sending" ? "Sending..." : "Ask for a walkthrough"}
      </button>
    </form>
  );
}
