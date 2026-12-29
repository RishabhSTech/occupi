"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ActivateButton({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const [unpaid, setUnpaid] = useState(false);
  async function activate() {
    const res = await fetch(`/api/properties/${propertyId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "ACTIVE" }),
    });
    if (res.ok) router.refresh();
    else if (res.status === 402) setUnpaid(true);
  }
  if (unpaid) {
    return <Link href="/admin/billing" className="inline-flex h-11 items-center text-sm font-medium underline">Pay to go live</Link>;
  }
  return (
    <button type="button" onClick={() => void activate()} className="ml-2 rounded border px-2 py-1">
      Activate
    </button>
  );
}
