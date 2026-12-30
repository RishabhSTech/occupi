"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/ui/field";

export function ReservationActions({ id, status, checkIn, checkOut }: { id: string; status: string; checkIn: string; checkOut: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"confirm" | "cancel" | null>(null);
  async function act(action: "confirm" | "cancel") {
    if (action === "cancel" && !confirm("Cancel this booking and free its nights?")) return;
    setError(null);
    setBusy(action);
    const res = await fetch(`/api/reservations/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
    setBusy(null);
    if (res.ok) return router.refresh();
    setError("Could not do that. Try again.");
  }
  const [dates, setDates] = useState<string | null>(null);
  async function move(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDates("Saving...");
    const f = new FormData(event.currentTarget);
    const res = await fetch(`/api/reservations/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ checkIn: f.get("checkIn"), checkOut: f.get("checkOut") }) });
    if (res.ok) {
      setDates("Dates changed.");
      return router.refresh();
    }
    const data = await res.json().catch(() => null);
    setDates(data?.message ?? "Could not change the dates. Check-out must be after check-in.");
  }
  const open = status === "PENDING" || status === "CONFIRMED";
  return (
    <div className="flex flex-col gap-4">
      {open && (
        <form onSubmit={move} className="panel flex flex-wrap items-end gap-3 p-4">
          <h2 className="w-full">Change dates</h2>
          <Field id="move-in" name="checkIn" type="date" label="Check-in" defaultValue={checkIn} required />
          <Field id="move-out" name="checkOut" type="date" label="Check-out" defaultValue={checkOut} required />
          <button type="submit" className="btn btn-secondary">Save new dates</button>
          {dates && <p role="status" className="w-full text-sm font-medium">{dates}</p>}
        </form>
      )}
    <div className="flex flex-wrap gap-2">
      {status === "PENDING" && <button className="btn btn-primary" disabled={!!busy} onClick={() => act("confirm")}>{busy === "confirm" ? "Confirming..." : "Confirm"}</button>}
      {(status === "PENDING" || status === "CONFIRMED") && <button className="btn btn-danger" disabled={!!busy} onClick={() => act("cancel")}>{busy === "cancel" ? "Cancelling..." : "Cancel booking"}</button>}
      {error && <p role="alert" className="w-full font-medium text-destructive">{error}</p>}
    </div>
    </div>
  );
}
