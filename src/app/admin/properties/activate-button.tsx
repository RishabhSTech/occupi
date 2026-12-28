"use client";

import { useRouter } from "next/navigation";

export function ActivateButton({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  async function activate() {
    const res = await fetch(`/api/properties/${propertyId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "ACTIVE" }),
    });
    if (res.ok) router.refresh();
  }
  return (
    <button type="button" onClick={() => void activate()} className="ml-2 rounded border px-2 py-1">
      Activate
    </button>
  );
}
