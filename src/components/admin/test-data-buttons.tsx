"use client";

import { FlaskConical, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** Loads or removes the practice homes and bookings. */
export function TestDataButton({ loaded }: { loaded: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState<string | null>(null);
  async function run() {
    if (loaded && !confirm("Remove the test homes, their bookings and requests? Your real homes are not touched.")) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/onboarding/sample", { method: loaded ? "DELETE" : "POST" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(res?.status === 403 ? "Only owners and managers can do this." : "That did not work. Try again.");
    startRefresh(() => router.refresh());
  }
  const working = busy || refreshing;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" disabled={working} onClick={() => void run()} className="btn btn-secondary">
        {loaded ? <Trash2 className="size-4" aria-hidden /> : <FlaskConical className="size-4" aria-hidden />}
        {working ? (loaded ? "Removing..." : "Adding...") : loaded ? "Remove test data" : "Try with test data"}
      </button>
      {error && <span role="alert" className="text-sm font-medium text-destructive">{error}</span>}
    </span>
  );
}
