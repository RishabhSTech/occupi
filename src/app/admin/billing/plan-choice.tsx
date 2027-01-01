"use client";

import { Check, Minus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { rupees, type Tier, TIERS } from "@/lib/billing/plans";

const FEATURES: [label: string, direct: boolean][] = [
  ["Calendar and two-way calendar links", true],
  ["Your own booking site", true],
  ["Guest emails and web check-in", true],
  ["Price rules, earnings, expenses and owner statement", true],
  ["Booking inbox: confirmation emails read by AI", false],
  ["Suggested prices with their reasons", false],
];

/** Direct and Pro side by side, with the way to move from one to the other. */
export function PlanChoice({ current, canChange, canSwitch }: { current: Tier; canChange: boolean; canSwitch: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function move(tier: Tier) {
    setBusy(true);
    setMessage(null);
    // A paid plan is moved by the team, so it goes to them as a request.
    const res = await fetch(canSwitch ? "/api/billing/plan" : "/api/billing/upgrade-request", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(canSwitch ? { tier } : { note: `Please move me to ${TIERS[tier].name}.` }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setMessage({ ok: false, text: "That did not work. Try again." });
    if (!canSwitch) return setMessage({ ok: true, text: "Thanks, we have your request and will be in touch." });
    router.refresh();
  }

  return (
    <>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {(["DIRECT", "PRO"] as const).map((tier) => {
          const mine = tier === current;
          return (
            <section key={tier} aria-label={TIERS[tier].name} className={`flex flex-col rounded-2xl border-2 p-4 ${mine ? "border-primary bg-primary/5" : "border-border"}`}>
              <p className="flex items-center justify-between gap-2">
                <b className="text-lg">{TIERS[tier].name}</b>
                {mine && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-white">Your plan</span>}
              </p>
              <p className="mt-1">
                <b className="text-3xl tabular-nums">{rupees(TIERS[tier].pricePaise)}</b> <span className="text-sm text-muted-foreground">+ GST, a live home a month</span>
              </p>
              <ul className="mt-4 flex flex-1 flex-col gap-2 text-sm">
                {FEATURES.map(([label, direct]) => {
                  const has = tier === "PRO" || direct;
                  return (
                    <li key={label} className={`flex gap-2 ${has ? "" : "text-muted-foreground"}`}>
                      {has ? <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" /> : <Minus aria-hidden className="mt-0.5 size-4 shrink-0" />}
                      <span>{label}{!has && <span className="sr-only"> (not included)</span>}</span>
                    </li>
                  );
                })}
              </ul>
              {canChange && !mine && (
                <button type="button" disabled={busy} onClick={() => void move(tier)} className="btn btn-primary mt-4">
                  {busy ? "One moment..." : canSwitch ? `Switch to ${TIERS[tier].name}` : `Ask to move to ${TIERS[tier].name}`}
                </button>
              )}
            </section>
          );
        })}
      </div>
      {message && <p role={message.ok ? "status" : "alert"} className={`mt-2 font-medium ${message.ok ? "" : "text-destructive"}`}>{message.text}</p>}
    </>
  );
}
