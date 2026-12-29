"use client";

import { useState } from "react";
import { Field } from "@/components/ui/field";

const primary = "inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50";
const link = "inline-flex min-h-11 items-center justify-center text-sm underline";

type Step = "password" | "email" | "code" | "newPassword";
type SignedIn = { organizationSlug: string | null; hasPassword: boolean; platformAdmin: boolean };

function leave({ organizationSlug, platformAdmin }: SignedIn) {
  const root = process.env.NEXT_PUBLIC_APP_ROOT_DOMAIN;
  window.location.href =
    organizationSlug && root ? `${window.location.protocol}//${organizationSlug}.${root}/admin` : platformAdmin ? "/platform" : `/start${window.location.search}`;
}

export function SignInForm({ startWithCode }: { startWithCode: boolean }) {
  const [step, setStep] = useState<Step>(startWithCode ? "email" : "password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [resetting, setResetting] = useState(false);
  const [signedIn, setSignedIn] = useState<SignedIn | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function post(url: string, body: unknown) {
    setError(null);
    setBusy(true);
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = (await res?.json().catch(() => ({}))) ?? {};
    setBusy(false);
    return { ok: Boolean(res?.ok), data };
  }

  function go(next: Step) {
    setError(null);
    setPassword("");
    setCode("");
    setStep(next);
  }

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    const res = await post("/api/auth/password/signin", { email, password });
    if (res.ok) leave(res.data);
    else setError("That email and password do not match. After 5 wrong tries, wait 15 minutes or use an emailed code.");
  }

  async function sendCode(event: React.FormEvent) {
    event.preventDefault();
    const res = await post("/api/auth/otp/request", { email });
    if (res.ok) setStep("code");
    else setError(res.data.error === "RATE_LIMITED" ? "Too many codes requested. Try again in an hour." : "Enter a valid email address.");
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    const res = await post("/api/auth/otp/verify", { email, code });
    if (!res.ok) return setError(res.data.error === "EXPIRED" ? "That code has expired. Request a new one." : "That code is not right.");
    if (res.data.hasPassword && !resetting) return leave(res.data);
    setSignedIn(res.data);
    go("newPassword");
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    const res = await post("/api/auth/password", { password });
    if (res.ok && signedIn) leave(signedIn);
    else setError(res.data.message ?? "Could not save the password. Try again.");
  }

  const emailField = <Field id="email" label="Email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />;
  const title = { password: "Sign in", email: resetting ? "Reset your password" : "Get started", code: "Check your email", newPassword: "Choose a password" }[step];
  const lead = {
    password: "Use your email and password.",
    email: "We email you a 6-digit code to check the address is yours.",
    code: "Enter the code we sent you.",
    newPassword: "You will sign in with your email and this password.",
  }[step];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{lead}</p>
      </div>
      {step === "password" && (
        <form onSubmit={signIn} className="flex flex-col gap-3">
          {emailField}
          <Field id="password" label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" disabled={busy} className={primary}>{busy ? "Signing in..." : "Sign in"}</button>
          <button type="button" className={link} onClick={() => { setResetting(false); go("email"); }}>New here? Get started</button>
          <button type="button" className={link} onClick={() => { setResetting(true); go("email"); }}>Forgot your password?</button>
        </form>
      )}
      {step === "email" && (
        <form onSubmit={sendCode} className="flex flex-col gap-3">
          {emailField}
          <button type="submit" disabled={busy} className={primary}>{busy ? "Sending..." : "Send code"}</button>
          <button type="button" className={link} onClick={() => go("password")}>Sign in with a password</button>
        </form>
      )}
      {step === "code" && (
        <form onSubmit={verify} className="flex flex-col gap-3">
          <Field id="code" label={`6-digit code sent to ${email}`} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" required value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit" disabled={busy} className={primary}>{busy ? "Checking..." : "Continue"}</button>
          <button type="button" className={link} onClick={() => go("email")}>Use a different email</button>
        </form>
      )}
      {step === "newPassword" && (
        <form onSubmit={savePassword} className="flex flex-col gap-3">
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <Field id="password" label="New password" type="password" autoComplete="new-password" minLength={8} maxLength={200} hint="At least 8 characters." required value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" disabled={busy} className={primary}>{busy ? "Saving..." : "Save and continue"}</button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
