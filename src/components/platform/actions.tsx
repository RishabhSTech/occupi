"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/bo/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/bo/components/ui/dialog";
import { GST_RATE_PERCENT, MAX_SAVED_PROPERTIES, type Tier, TIERS } from "@/lib/billing/plans";

type ButtonLook = { variant?: "default" | "outline" | "destructive" | "ghost"; size?: "default" | "sm" };

export type PayTarget = { id: string; name: string; tier: Tier; homes: number; freeUntil?: string | null };

const field = "h-10 w-full rounded-lg border border-input px-4 text-sm";

async function send(path: string, method: "PATCH" | "POST", body: unknown): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; message: string }> {
  const res = await fetch(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!res) return { ok: false, message: "No connection. Nothing was changed." };
  const data = ((await res.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (res.ok) return { ok: true, data };
  return { ok: false, message: typeof data.message === "string" ? data.message : "That did not work. Nothing was changed." };
}

const todayIST = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

/** Records money already received by bank or UPI: gives paid time and issues the invoice. */
export function RecordPayment({ targets, sample, label = "Record payment", variant = "default", size = "default" }: { targets: PayTarget[]; sample: boolean; label?: string } & ButtonLook) {
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [businessId, setBusinessId] = useState("");
  const [homes, setHomes] = useState("1");
  const [months, setMonths] = useState("1");
  const [typedAmount, setTypedAmount] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  const [paidOn, setPaidOn] = useState("");
  const [tier, setTier] = useState<Tier>("PRO");

  const target = targets.find((t) => t.id === businessId);
  const price = TIERS[tier].pricePaise / 100;
  const amount = typedAmount ?? String(price * (Number(homes) || 0) * (Number(months) || 0));
  const gst = Math.round(Number(amount) * GST_RATE_PERCENT) / 100;

  function pick(next: string) {
    setBusinessId(next);
    setHomes(String(Math.max(1, targets.find((t) => t.id === next)?.homes ?? 1)));
    setTier(targets.find((t) => t.id === next)?.tier ?? "PRO");
    setTypedAmount(null);
  }
  function start() {
    pick(targets.length === 1 ? targets[0].id : "");
    setMonths("1");
    setReference("");
    setPaidOn(todayIST());
    setOpen(true);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sample) {
      setOpen(false);
      toast.info("Sample data: nothing was saved.");
      return;
    }
    setBusy(true);
    const res = await send(`/api/platform/organizations/${businessId}/payments`, "POST", {
      baseAmountPaise: Math.round(Number(amount) * 100),
      reference,
      // Today keeps the exact time; an earlier day is stored as noon in India.
      paidOn: paidOn === todayIST() ? new Date().toISOString() : `${paidOn}T12:00:00+05:30`,
      months: Number(months),
      properties: Number(homes),
      tier,
    });
    setBusy(false);
    if (!res.ok) return void toast.error(res.message);
    setOpen(false);
    toast.success(res.data.duplicate ? `Already recorded as invoice ${res.data.invoiceNumber}` : `Invoice ${res.data.invoiceNumber} issued`);
    router.refresh();
  }

  return (
    <>
      <Button variant={variant} size={size} onClick={start}>{label}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{targets.length === 1 ? `Payment from ${targets[0].name}` : "Record a payment"}</DialogTitle>
            <DialogDescription>Only for money that has already reached you.{target?.freeUntil ? ` Free until ${new Date(target.freeUntil).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}; the months paid here start after that.` : ""}</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="grid gap-4">
            {targets.length > 1 && (
              <label className="grid gap-2 text-sm font-medium" htmlFor={`${id}-b`}>Business
                <select id={`${id}-b`} required value={businessId} onChange={(e) => pick(e.target.value)} className={field}>
                  <option value="">Choose a business</option>
                  {[...targets].sort((a, b) => a.name.localeCompare(b.name)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </label>
            )}
            <label className="grid gap-2 text-sm font-medium" htmlFor={`${id}-t`}>Plan paid for
              <select id={`${id}-t`} value={tier} onChange={(e) => { setTier(e.target.value as Tier); setTypedAmount(null); }} className={field}>
                {(["DIRECT", "PRO"] as const).map((t) => <option key={t} value={t}>{TIERS[t].name}, ₹{(TIERS[t].pricePaise / 100).toLocaleString("en-IN")} a home a month</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="grid gap-2 text-sm font-medium" htmlFor={`${id}-h`}>Live homes
                <input id={`${id}-h`} required type="number" min={1} max={MAX_SAVED_PROPERTIES} value={homes} onChange={(e) => { setHomes(e.target.value); setTypedAmount(null); }} className={field} />
              </label>
              <label className="grid gap-2 text-sm font-medium" htmlFor={`${id}-m`}>Months
                <input id={`${id}-m`} required type="number" min={1} max={24} value={months} onChange={(e) => { setMonths(e.target.value); setTypedAmount(null); }} className={field} />
              </label>
              <label className="grid gap-2 text-sm font-medium" htmlFor={`${id}-a`}>Amount before GST (₹)
                <input id={`${id}-a`} required type="number" min={1} step="0.01" value={amount} onChange={(e) => setTypedAmount(e.target.value)} className={field} />
              </label>
              <label className="grid gap-2 text-sm font-medium" htmlFor={`${id}-d`}>Paid on
                <input id={`${id}-d`} required type="date" max={todayIST()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={field} />
              </label>
            </div>
            <label className="grid gap-2 text-sm font-medium" htmlFor={`${id}-r`}>Bank or UPI reference
              <input id={`${id}-r`} required maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} className={field} />
            </label>
            <p className="rounded-lg bg-muted px-4 py-2 text-sm tabular-nums">
              With {GST_RATE_PERCENT}% GST (₹{gst.toLocaleString("en-IN")}) the invoice total is <strong>₹{(Number(amount) + gst).toLocaleString("en-IN")}</strong>.
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy || !businessId}>{busy ? "Saving..." : "Record and invoice"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export type ConfirmRequest = { path: string; method: "PATCH" | "POST"; body: Record<string, unknown> };

/** A change that asks first, in plain words. `ask` adds one input whose value goes into the body. */
export function ConfirmAction({
  label,
  title,
  text,
  request,
  done,
  sample,
  ask,
  variant = "outline",
  size = "default",
}: {
  label: string;
  title: string;
  text: string;
  request: ConfirmRequest;
  done: string;
  sample: boolean;
  ask?: { name: string; label: string; type: "text" | "number"; initial?: string };
} & ButtonLook) {
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [value, setValue] = useState(ask?.initial ?? "");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sample) {
      setOpen(false);
      toast.info("Sample data: nothing was saved.");
      return;
    }
    setBusy(true);
    const extra = ask ? { [ask.name]: ask.type === "number" ? Number(value) : value } : {};
    const res = await send(request.path, request.method, { ...request.body, ...extra });
    setBusy(false);
    if (!res.ok) return void toast.error(res.message);
    setOpen(false);
    toast.success(done);
    router.refresh();
  }

  return (
    <>
      <Button variant={variant} size={size} onClick={() => { setValue(ask?.initial ?? ""); setOpen(true); }}>{label}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{text}</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="grid gap-4">
            {ask && (
              <label className="grid gap-2 text-sm font-medium" htmlFor={id}>{ask.label}
                <input id={id} required type={ask.type} min={ask.type === "number" ? 1 : undefined} max={ask.type === "number" ? MAX_SAVED_PROPERTIES : undefined} maxLength={500} value={value} onChange={(e) => setValue(e.target.value)} className={field} />
              </label>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant={variant === "destructive" ? "destructive" : "default"} disabled={busy}>{busy ? "Saving..." : label}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
