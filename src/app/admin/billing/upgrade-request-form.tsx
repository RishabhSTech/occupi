"use client";
import { useState } from "react";
import { TextAreaField } from "@/components/ui/field";

export function UpgradeRequestForm() {
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const res = await fetch("/api/billing/upgrade-request", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note }) }).catch(() => null);
    setState(res?.ok ? "sent" : "error");
  }
  if (state === "sent") return <p role="status" className="mt-3 font-semibold">Thanks, we have your request and will be in touch.</p>;
  return (
    <form onSubmit={send} className="mt-3 flex flex-col gap-3">
      <TextAreaField id="upgrade-note" label="How many properties, and anything else we should know" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      <button type="submit" className="btn btn-primary self-start" disabled={state === "sending"}>{state === "sending" ? "Sending..." : "Ask to pay"}</button>
      {state === "error" && <p role="alert" className="font-medium text-destructive">Could not send. Try again.</p>}
    </form>
  );
}
