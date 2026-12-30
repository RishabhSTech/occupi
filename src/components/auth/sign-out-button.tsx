"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";

export function SignOutButton({ className = "link", label = "Sign out" }: { className?: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    const res = await fetch("/api/auth/signout", { method: "POST" }).catch(() => null);
    if (!res?.ok) return setBusy(false);
    // A full load: nothing from the signed-in pages may stay in memory.
    window.location.assign("/signin");
  }
  return (
    <button type="button" onClick={() => void signOut()} disabled={busy} className={className}>
      <LogOut aria-hidden className="mr-2 inline size-4" />
      {label}
    </button>
  );
}
