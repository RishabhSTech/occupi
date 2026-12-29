"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ActivateButton({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [unpaid, setUnpaid] = useState(false);
  async function activate() {
    setError(null);
    const res = await fetch(`/api/properties/${propertyId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "ACTIVE" }),
    });
    if (res.ok) return router.refresh();
    if (res.status === 402) return setUnpaid(true);
    setError("Could not make it live. Try again.");
  }
  if (unpaid) return <Link href="/admin/billing" className="btn btn-primary">Pay to go live</Link>;
  return (
    <>
      <button type="button" onClick={() => void activate()} className="btn btn-primary">Make live</button>
      {error && <p role="alert" className="w-full font-medium text-destructive">{error}</p>}
    </>
  );
}
