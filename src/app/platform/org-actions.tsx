"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FOUNDING_PRICE_PAISE, PRO_PRICE_PAISE } from "@/lib/billing/plans";

async function call(path: string, method: string, body: unknown): Promise<string | null> {
  const res = await fetch(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (res.ok) return null;
  return ((await res.json().catch(() => null)) as { message?: string; error?: string } | null)?.message ?? "Failed";
}

export function OrgActions({ id, status, plan, founding, canGrantReferral, properties }: { id: string; status: string; plan: string; founding: boolean; canGrantReferral: boolean; properties: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const price = (founding ? FOUNDING_PRICE_PAISE : PRO_PRICE_PAISE) / 100;
  const [count, setCount] = useState(String(properties));
  const [amount, setAmount] = useState(String(price * properties));
  const [reference, setReference] = useState("");
  const [months, setMonths] = useState("1");
  const run = async (fn: () => Promise<string | null>) => {
    setError(await fn());
    router.refresh();
  };
  const patch = (body: unknown) => run(() => call(`/api/platform/organizations/${id}`, "PATCH", body));
  return (
    <div className="mt-2 flex flex-col gap-2">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => call(`/api/platform/organizations/${id}/payments`, "POST", { baseAmountPaise: Math.round(Number(amount) * 100), reference, paidOn: new Date().toISOString(), months: Number(months), properties: Number(count) }));
        }}
      >
        <label>Live properties covered<input className="ml-1 w-16 rounded border p-1" inputMode="numeric" value={count} onChange={(e) => { setCount(e.target.value); setAmount(String(price * Number(e.target.value) * Number(months))); }} /></label>
        <label>Amount before GST (Rs)<input className="ml-1 w-24 rounded border p-1" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label>Months<input className="ml-1 w-16 rounded border p-1" value={months} onChange={(e) => { setMonths(e.target.value); setAmount(String(price * Number(count) * Number(e.target.value))); }} /></label>
        <label>Bank or UPI reference<input className="ml-1 rounded border p-1" required value={reference} onChange={(e) => setReference(e.target.value)} /></label>
        <button className="rounded border px-3 py-1">Record payment</button>
      </form>
      <div className="flex flex-wrap gap-2">
        {plan === "PRO" && <button className="rounded border px-3 py-1" onClick={() => confirm("End paid time now? Their live properties are hidden from the public site.") && patch({ plan: "FREE" })}>End paid time</button>}
        <button className="rounded border px-3 py-1" onClick={() => patch({ founding: !founding })}>{founding ? "Remove founding" : "Mark founding"}</button>
        {canGrantReferral && <button className="rounded border px-3 py-1" onClick={() => confirm("Give the referring business one free month?") && run(() => call(`/api/platform/organizations/${id}/referral`, "POST", {}))}>Grant referral month</button>}
        {status === "ACTIVE" ? (
          <button className="rounded border px-3 py-1" onClick={() => { const reason = prompt("Reason for suspending (saved in the audit log)"); if (reason) patch({ status: "SUSPENDED", reason }); }}>Suspend</button>
        ) : (
          <button className="rounded border px-3 py-1" onClick={() => patch({ status: "ACTIVE", reason: "reinstated" })}>Reinstate</button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
