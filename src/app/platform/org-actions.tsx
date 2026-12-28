"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

async function call(path: string, method: string, body: unknown): Promise<string | null> {
  const res = await fetch(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (res.ok) return null;
  return ((await res.json().catch(() => null)) as { message?: string; error?: string } | null)?.message ?? "Failed";
}

export function OrgActions({ id, status, plan, founding, canGrantReferral }: { id: string; status: string; plan: string; founding: boolean; canGrantReferral: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState("999");
  const [reference, setReference] = useState("");
  const [months, setMonths] = useState("1");
  const run = async (fn: () => Promise<string | null>) => {
    setError(await fn());
    router.refresh();
  };
  const patch = (body: unknown) => run(() => call(`/api/platform/organizations/${id}`, "PATCH", body));
  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => call(`/api/platform/organizations/${id}/payments`, "POST", { baseAmountPaise: Math.round(Number(amount) * 100), reference, paidOn: new Date().toISOString(), months: Number(months) }));
        }}
      >
        <label className="flex flex-col text-sm font-semibold">Amount before GST (₹)<input className="input w-36" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label className="flex flex-col text-sm font-semibold">Months<input className="input w-20" value={months} onChange={(e) => setMonths(e.target.value)} /></label>
        <label className="flex flex-col text-sm font-semibold">Bank or UPI reference<input className="input w-56" required value={reference} onChange={(e) => setReference(e.target.value)} /></label>
        <button className="btn btn-primary">Record payment and upgrade</button>
      </form>
      <div className="flex flex-wrap gap-2">
        {plan === "PRO" && <button className="btn btn-secondary btn-sm" onClick={() => confirm("End paid time now? Extra properties get locked.") && patch({ plan: "FREE" })}>Move to Free</button>}
        <button className="btn btn-secondary btn-sm" onClick={() => patch({ founding: !founding })}>{founding ? "Remove founding" : "Mark founding"}</button>
        {canGrantReferral && <button className="btn btn-secondary btn-sm" onClick={() => confirm("Give the referring business one free month of Pro?") && run(() => call(`/api/platform/organizations/${id}/referral`, "POST", {}))}>Grant referral month</button>}
        {status === "ACTIVE" ? (
          <button className="btn btn-danger btn-sm" onClick={() => { const reason = prompt("Reason for suspending (saved in the audit log)"); if (reason) patch({ status: "SUSPENDED", reason }); }}>Suspend</button>
        ) : (
          <button className="btn btn-secondary btn-sm" onClick={() => patch({ status: "ACTIVE", reason: "reinstated" })}>Reinstate</button>
        )}
      </div>
      {error && <p role="alert" className="font-medium text-destructive">{error}</p>}
    </div>
  );
}
