"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function HandledButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function mark() {
    setBusy(true);
    const res = await fetch(`/api/enquiries/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "HANDLED" }) });
    setBusy(false);
    if (res.ok) router.refresh();
  }
  return <button type="button" disabled={busy} onClick={() => void mark()} className="btn btn-secondary">{busy ? "Saving..." : "Mark handled"}</button>;
}
