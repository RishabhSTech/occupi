"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Field } from "@/components/ui/field";

type Check = { status: "AVAILABLE" | "TAKEN" | "RESERVED" | "INVALID"; slug: string } | null;
const MESSAGE = { AVAILABLE: null, TAKEN: "That address is taken.", RESERVED: "That address is reserved.", INVALID: "Use 3 or more letters or numbers." } as const;

const toSlug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

export function StartWizard({ referralCode, initialName = "" }: { referralCode?: string; initialName?: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [slug, setSlug] = useState(toSlug(initialName));
  const [touched, setTouched] = useState(false);
  const [check, setCheck] = useState<Check>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const root = process.env.NEXT_PUBLIC_APP_ROOT_DOMAIN ?? "occupi.app";

  useEffect(() => {
    if (!slug.trim()) return;
    const t = setTimeout(async () => {
      const res = await fetch(`/api/organizations/slug-check?slug=${encodeURIComponent(slug)}`);
      setCheck(res.ok ? await res.json() : null);
    }, 350);
    return () => clearTimeout(t);
  }, [slug]);

  function onName(value: string) {
    setName(value);
    if (!touched) setSlug(toSlug(value));
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const res = await fetch("/api/organizations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, slug, referralCode }) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) return router.push("/signin");
    if (!res.ok) {
      setBusy(false);
      setError(data.error === "SLUG_TAKEN" ? "That address is taken." : data.error === "NAME_EMPTY" ? "Enter your business name." : "Choose a different address (3+ letters or numbers).");
      return;
    }
    const base = process.env.NEXT_PUBLIC_APP_ROOT_DOMAIN;
    window.location.href = base ? `${window.location.protocol}//${data.slug}.${base}/admin/welcome` : "/admin/welcome";
  }

  const problem = check && check.slug === slug.trim().toLowerCase() ? MESSAGE[check.status] : null;
  return (
    <form onSubmit={create} className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Step 1 of 4</p>
        <div role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={4} aria-valuenow={1} className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full w-1/4 bg-primary" /></div>
        <h1 className="mt-4 text-2xl font-semibold">Name your business</h1>
        <p className="mt-1 text-sm text-muted-foreground">This is what guests see on your booking site.</p>
      </div>
      <Field id="name" label="Business name" required value={name} onChange={(e) => onName(e.target.value)} placeholder="Lime Kraft Home Stays" />
      <Field id="slug" label="Your address" required value={slug} onChange={(e) => { setTouched(true); setSlug(e.target.value); }} error={problem} hint={slug ? `Guests will visit ${slug.trim().toLowerCase()}.${root}` : undefined} placeholder="lime-kraft" />
      {check?.status === "AVAILABLE" && check.slug === slug.trim().toLowerCase() && <p className="text-sm text-primary">That address is free.</p>}
      <button type="submit" disabled={busy || !name.trim() || !slug.trim() || !!problem} className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Creating..." : "Create my site"}</button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}
