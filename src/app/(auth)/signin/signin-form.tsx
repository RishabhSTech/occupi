"use client";

import { useState } from "react";
import { Field } from "@/components/ui/field";

const primary = "btn btn-primary btn-lg w-full";

export function SignInForm({ referralCode }: { referralCode?: string }) {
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
    else setError(res.data.error === "RATE_LIMITED" ? "Too many codes requested. Try again in an hour." : res.data.error ? "Enter a valid email address." : "We could not send the code. Try again in a few minutes.");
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
    if (res.data.platformAdmin) window.location.href = "/platform";
    else if (slug && root) window.location.href = `${window.location.protocol}//${slug}.${root}/admin`;
    else window.location.href = referralCode ? `/start?ref=${referralCode}` : "/start";
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-3xl">{step === "email" ? "Sign in or sign up" : "Check your email"}</h1>
        <p className="mt-1.5 text-muted-foreground">{step === "email" ? "We email you a 6-digit code. There is no password to remember." : `We sent a 6-digit code to ${email}. Check spam if it is not there.`}</p>
      </div>
      {step === "email" ? (
        <form onSubmit={sendCode} className="flex flex-col gap-4">
          <Field id="email" label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" disabled={busy} className={primary}>{busy ? "Sending..." : "Send code"}</button>
        </form>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-4">
          <Field id="code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit" disabled={busy} className={primary}>{busy ? "Checking..." : "Continue"}</button>
          <button type="button" className="link min-h-11 self-center" onClick={() => { setStep("email"); setCode(""); }}>Use a different email</button>
        </form>
      )}
      {error && <p role="alert" className="font-medium text-destructive">{error}</p>}
    </div>
  );
}
