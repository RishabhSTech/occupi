"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ReservationActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function act(action: "confirm" | "cancel") {
    if (action === "cancel" && !confirm("Cancel this booking and free its nights?")) return;
    setError(null);
    const res = await fetch(`/api/reservations/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
    if (res.ok) return router.refresh();
    setError("Could not do that. Try again.");
  }
  const btn = "inline-flex h-11 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted";
  return (
    <div className="flex flex-wrap gap-2">
      {status === "PENDING" && <button className="inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => act("confirm")}>Confirm</button>}
      {(status === "PENDING" || status === "CONFIRMED") && <button className={btn} onClick={() => act("cancel")}>Cancel booking</button>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
