"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PlanPicker } from "@/components/billing/plan-picker";
import type { Tier } from "@/lib/billing/plans";
import { Field } from "@/components/ui/field";
import { normaliseSlug } from "@/lib/tenancy/slug";

type Check = { status: "AVAILABLE" | "TAKEN" | "RESERVED" | "INVALID"; slug: string } | null;
const MESSAGE = { AVAILABLE: null, TAKEN: "That address is taken.", RESERVED: "That address is reserved.", INVALID: "Use 3 or more letters or numbers." } as const;

export function StartWizard({ referralCode, picked = "PRO" }: { referralCode?: string; picked?: Tier }) {
  const router = useRouter();
  const [tier, setTier] = useState<Tier>(picked);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const [check, setCheck] = useState<Check>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const root = process.env.NEXT_PUBLIC_APP_ROOT_DOMAIN ?? "occupi.app";

  useEffect(() => {
    if (!slug.trim()) return;
    const t = setTimeout(async () => {
      const res = await fetch(`/api/organizations/slug-check?slug=${encodeURIComponent(slug)}`).catch(() => null);
      setCheck(res?.ok ? await res.json() : null);
    }, 350);
    return () => clearTimeout(t);
  }, [slug]);

  function onName(value: string) {
    setName(value);
    if (!touched) setSlug(value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40));
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const res = await fetch("/api/organizations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, slug, referralCode, plan: tier }) }).catch(() => null);
    if (!res) {
      setBusy(false);
      setError("No connection. Check your internet and try again.");
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) return router.push("/signin");
    if (!res.ok) {
      setBusy(false);
      setError(data.error === "SLUG_TAKEN" ? "That address is taken." : data.error === "NAME_EMPTY" ? "Enter your business name." : data.error === "NAME_TOO_LONG" ? "Use 80 characters or fewer for the name." : "Choose a different address (3+ letters or numbers).");
      return;
    }
    // The response has chosen the new business for the dashboard.
    window.location.href = "/admin/welcome";
  }

  // What the address will really be: spaces become hyphens, other marks are dropped.
  const address = normaliseSlug(slug);
  const problem = check && check.slug === address ? MESSAGE[check.status] : null;
  return (
    <form onSubmit={create} className="flex flex-col gap-5">
      <div>
        <p className="font-semibold text-primary">Step 1 of 3</p>
        <div role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={3} aria-valuenow={1} className="mt-2 flex gap-1.5">
          <span className="h-2 flex-1 rounded-full bg-primary" />
          <span className="h-2 flex-1 rounded-full bg-secondary" />
          <span className="h-2 flex-1 rounded-full bg-secondary" />
        </div>
        <h1 className="mt-5 text-3xl">Name your business</h1>
        <p className="mt-1.5 text-muted-foreground">Guests see this on your booking site.</p>
      </div>
      <Field id="name" label="Business name" required maxLength={80} value={name} onChange={(e) => onName(e.target.value)} placeholder="Palm Court Stays" />
      <Field id="slug" label="Your booking site address" required value={slug} onChange={(e) => { setTouched(true); setSlug(e.target.value); }} error={problem} hint={address ? `Guests will visit ${root}/s/${address}` : "English letters, numbers and hyphens."} placeholder="palm-court" />
      {check?.status === "AVAILABLE" && check.slug === address && <p role="status" className="-mt-3 font-semibold text-primary">That address is free.</p>}
      <PlanPicker value={tier} onChange={setTier} />
      <button type="submit" disabled={busy || !name.trim() || !slug.trim() || !!problem} className="btn btn-primary btn-lg">{busy ? "Creating..." : "Create my site"}</button>
      {error && <p role="alert" className="font-medium text-destructive">{error}</p>}
    </form>
  );
}
