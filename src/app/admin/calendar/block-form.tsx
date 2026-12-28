"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function BlockForm({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function send(method: "POST" | "DELETE", form: HTMLFormElement) {
    setMessage(null);
    const f = new FormData(form);
    const res = await fetch("/api/blocks", {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ propertyId, from: f.get("from"), to: f.get("to"), reason: f.get("reason") || "Blocked" }),
    });
    if (res.ok) return router.refresh();
    setMessage(res.status === 409 ? "Some of those nights are already taken." : res.status === 403 ? "Your role cannot do this." : "Check the dates (the end date is the day after the last night).");
  }

  return (
    <form className="mt-6 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void send("POST", e.currentTarget); }}>
      <h2 className="text-lg font-medium">Block or unblock nights</h2>
      <label>From <input name="from" type="date" required className="rounded border p-1" /></label>
      <label>To (check-out day) <input name="to" type="date" required className="rounded border p-1" /></label>
      <input name="reason" placeholder="Reason" className="rounded border p-2" />
      <div className="flex gap-2">
        <button type="submit" className="rounded bg-black p-2 text-white">Block</button>
        <button type="button" className="rounded border p-2" onClick={(e) => void send("DELETE", e.currentTarget.form!)}>Unblock</button>
      </div>
      {message && <p role="alert" className="text-red-700">{message}</p>}
    </form>
  );
}
