"use client";

import { useState } from "react";
import { Field } from "@/components/ui/field";

const primary = "btn btn-primary btn-lg w-full";

/** `next` is where a person with no business yet goes after signing in. */
export function SignInForm({ next = "/start" }: { next?: string }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  /** Never throws: a dropped connection reads as a failed request, so no button stays stuck. */
  async function post(url: string, body: unknown) {
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      return { ok: res.ok, data: await res.json().catch(() => ({})) };
    } catch {
      return { ok: false, data: { error: "OFFLINE" } };
    }
  }

  async function requestCode() {
    setError(null);
    setNotice(null);
    setBusy(true);
    const res = await post("/api/auth/otp/request", { email });
    setBusy(false);
    if (res.ok) {
      setCode("");
      setStep("code");
    } else setError(res.data.error === "RATE_LIMITED" ? "Too many codes requested. Try again in an hour." : res.data.error === "INVALID_EMAIL" ? "Enter a valid email address." : res.data.error === "OFFLINE" ? "No connection. Check your internet and try again." : "We could not send the code. Try again in a few minutes.");
    return res.ok;
  }

  async function sendCode(event: React.FormEvent) {
    event.preventDefault();
    await requestCode();
  }

  async function resend() {
    if (await requestCode()) setNotice("A new code is on its way. Only the newest one works.");
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    const res = await post("/api/auth/otp/verify", { email, code });
    if (!res.ok) {
      setBusy(false);
      setError(res.data.error === "EXPIRED" ? "That code has expired. Send a new one." : res.data.error === "TOO_MANY_ATTEMPTS" ? "Too many wrong tries. Send a new code." : res.data.error === "INVALID" ? "That code is not right." : res.data.error === "OFFLINE" ? "No connection. Check your internet and try again." : "We could not check the code. Try again in a few minutes.");
      return;
    }
    const slug: string | null = res.data.organizationSlug;
    if (res.data.platformAdmin) window.location.href = "/platform";
    else if (slug) window.location.href = "/admin";
    else window.location.href = next;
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
          <Field id="code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          <button type="submit" disabled={busy} className={primary}>{busy ? "Checking..." : "Continue"}</button>
          <button type="button" disabled={busy} className="link min-h-11 self-center" onClick={() => void resend()}>Send a new code</button>
          <button type="button" className="link min-h-11 self-center" onClick={() => { setStep("email"); setCode(""); setError(null); setNotice(null); }}>Use a different email</button>
        </form>
      )}
      {notice && <p role="status" className="font-medium text-primary">{notice}</p>}
      {error && <p role="alert" className="font-medium text-destructive">{error}</p>}
    </div>
  );
}
