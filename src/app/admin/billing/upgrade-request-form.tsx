"use client";
import { useState } from "react";

export function UpgradeRequestForm() {
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const res = await fetch("/api/billing/upgrade-request", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note }) });
    setState(res.ok ? "sent" : "error");
  }
  if (state === "sent") return <p className="mt-3">Thanks, we have your request and will be in touch.</p>;
  return (
    <form onSubmit={send} className="mt-3 flex flex-col gap-2">
      <textarea className="rounded border p-2" rows={3} maxLength={1000} placeholder="How many properties, and anything else we should know" aria-label="Your request" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="self-start rounded border px-3 py-1" disabled={state === "sending"}>{state === "sending" ? "Sending..." : "Ask to pay"}</button>
      {state === "error" && <p role="alert">Could not send. Try again.</p>}
    </form>
  );
}
