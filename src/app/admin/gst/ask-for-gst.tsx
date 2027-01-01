"use client";

import { useState } from "react";

export function AskForGst() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  async function ask() {
    setState("sending");
    const res = await fetch("/api/billing/upgrade-request", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note: "GST add-on: please tell us the price and switch it on." }) }).catch(() => null);
    setState(res?.ok ? "sent" : "error");
  }
  if (state === "sent") return <p role="status" className="mt-4 font-semibold">Thanks, we have your request and will be in touch.</p>;
  return (
    <div className="mt-4 flex flex-col gap-4">
      <button type="button" onClick={() => void ask()} disabled={state === "sending"} className="btn btn-primary self-start">{state === "sending" ? "Sending..." : "Ask for the GST add-on"}</button>
      {state === "error" && <p role="alert" className="font-medium text-destructive">Could not send. Try again.</p>}
    </div>
  );
}
