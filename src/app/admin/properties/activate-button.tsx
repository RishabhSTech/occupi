"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ActivateButton({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function activate() {
    setError(null);
    const res = await fetch(`/api/properties/${propertyId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "ACTIVE" }),
    });
    if (res.ok) return router.refresh();
    setError(res.status === 402 ? "This home is over your plan limit." : "Could not make it live. Try again.");
  }
  return (
    <>
      <button type="button" onClick={() => void activate()} className="btn btn-primary">Make live</button>
      {error && <p role="alert" className="w-full font-medium text-destructive">{error}</p>}
    </>
  );
}
