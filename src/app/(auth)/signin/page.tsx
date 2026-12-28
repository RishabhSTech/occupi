"use client";

import { useState } from "react";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [error, setError] = useState<string | null>(null);

  async function post(url: string, body: unknown) {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { ok: res.ok, data: await res.json().catch(() => ({})) };
  }

  async function sendCode(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const res = await post("/api/auth/otp/request", { email });
    if (res.ok) setStep("code");
    else setError(res.data.error === "RATE_LIMITED" ? "Too many codes requested. Try again in an hour." : "Enter a valid email address.");
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const res = await post("/api/auth/otp/verify", { email, code });
    if (!res.ok) {
      setError(res.data.error === "EXPIRED" ? "That code has expired. Request a new one." : "That code is not right.");
      return;
    }
    const slug: string | null = res.data.organizationSlug;
    const root = process.env.NEXT_PUBLIC_APP_ROOT_DOMAIN;
    window.location.href = slug && root ? `${window.location.protocol}//${slug}.${root}/admin` : "/start";
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      {step === "email" ? (
        <form onSubmit={sendCode} className="flex flex-col gap-3">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="rounded border p-2" />
          <button type="submit" className="rounded bg-black p-2 text-white">Send code</button>
        </form>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-3">
          <label htmlFor="code">6-digit code sent to {email}</label>
          <input id="code" inputMode="numeric" pattern="\d{6}" required value={code} onChange={(e) => setCode(e.target.value)} className="rounded border p-2" />
          <button type="submit" className="rounded bg-black p-2 text-white">Continue</button>
        </form>
      )}
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </main>
  );
}
