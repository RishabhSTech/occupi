"use client";

import { useRouter } from "next/navigation";

export function HandledButton({ id }: { id: string }) {
  const router = useRouter();
  async function mark() {
    const res = await fetch(`/api/enquiries/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "HANDLED" }) });
    if (res.ok) router.refresh();
  }
  return <button type="button" onClick={() => void mark()} className="ml-2 rounded border px-2 py-1">Mark handled</button>;
}
