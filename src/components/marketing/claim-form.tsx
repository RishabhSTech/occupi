"use client";

import { useId, useState } from "react";
import { normaliseSlug } from "@/lib/tenancy/slug";
import { PRIMARY_CTA } from "./cta";

/** A plain GET form, so it works before scripts load. The name is carried through sign-in into setup. */
export function ClaimForm({ center = false }: { center?: boolean }) {
  const id = useId();
  const [name, setName] = useState("");
  const root = process.env.NEXT_PUBLIC_APP_ROOT_DOMAIN?.split(":")[0] || "occupi.app";
  return (
    <form action="/signin" method="get" className={center ? "mx-auto max-w-xl text-left" : "max-w-xl"}>
      <label htmlFor={id} className="text-sm font-semibold">What is your stay called?</label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input id={id} name="name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Coorg Coffee Cottage" className="h-12 w-full min-w-0 shrink-0 rounded-lg sm:w-auto sm:flex-1 sm:shrink border border-input bg-card px-4 text-base text-foreground" />
        <button type="submit" className={PRIMARY_CTA}>Claim my address</button>
      </div>
      <p className="mt-2 break-all text-sm opacity-75">Your site: <strong>{normaliseSlug(name) || "your-stay"}.{root}</strong>. Pay only when you go live.</p>
    </form>
  );
}
