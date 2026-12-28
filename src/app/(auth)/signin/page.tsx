"use client";

import { useState } from "react";
import { Field } from "@/components/ui/field";

const primary = "inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function post(url: string, body: unknown) {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { ok: res.ok, data: await res.json().catch(() => ({})) };
  }

  async function sendCode(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const res = await post("/api/auth/otp/request", { email });
    setBusy(false);
    if (res.ok) setStep("code");
    else setError(res.data.error === "RATE_LIMITED" ? "Too many codes requested. Try again in an hour." : "Enter a valid email address.");
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const res = await post("/api/auth/otp/verify", { email, code });
    if (!res.ok) {
      setBusy(false);
      setError(res.data.error === "EXPIRED" ? "That code has expired. Request a new one." : "That code is not right.");
      return;
    }
    const slug: string | null = res.data.organizationSlug;
    const root = process.env.NEXT_PUBLIC_APP_ROOT_DOMAIN;
    window.location.href = slug && root ? `${window.location.protocol}//${slug}.${root}/admin` : "/start";
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Sign in or start free</h1>
        <p className="mt-1 text-sm text-muted-foreground">We email you a 6-digit code. No password to remember.</p>
      </div>
      {step === "email" ? (
        <form onSubmit={sendCode} className="flex flex-col gap-3">
          <Field id="email" label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" disabled={busy} className={primary}>{busy ? "Sending..." : "Send code"}</button>
        </form>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-3">
          <Field id="code" label={`6-digit code sent to ${email}`} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" required value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit" disabled={busy} className={primary}>{busy ? "Checking..." : "Continue"}</button>
          <button type="button" className="text-sm underline" onClick={() => { setStep("email"); setCode(""); }}>Use a different email</button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
