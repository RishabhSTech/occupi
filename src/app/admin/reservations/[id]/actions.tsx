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
  return (
    <div className="flex flex-wrap gap-2">
      {status === "PENDING" && <button className="btn btn-primary" onClick={() => act("confirm")}>Confirm</button>}
      {(status === "PENDING" || status === "CONFIRMED") && <button className="btn btn-danger" onClick={() => act("cancel")}>Cancel booking</button>}
      {error && <p role="alert" className="w-full font-medium text-destructive">{error}</p>}
    </div>
  );
}
