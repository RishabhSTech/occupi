"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function StartPage() {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const res = await fetch("/api/organizations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, slug }) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) return router.push("/signin");
    if (!res.ok) {
      setError(data.error === "SLUG_TAKEN" ? "That address is taken." : data.error === "NAME_EMPTY" ? "Enter your business name." : "Choose a different address (3+ letters or numbers).");
      return;
    }
    const root = process.env.NEXT_PUBLIC_APP_ROOT_DOMAIN;
    window.location.href = root ? `${window.location.protocol}//${data.slug}.${root}/admin` : "/admin";
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Name your business</h1>
      <form onSubmit={create} className="flex flex-col gap-3">
        <label htmlFor="name">Business name</label>
        <input id="name" required value={name} onChange={(e) => setName(e.target.value)} className="rounded border p-2" />
        <label htmlFor="slug">Your address</label>
        <input id="slug" required value={slug} onChange={(e) => setSlug(e.target.value)} className="rounded border p-2" placeholder="lime-kraft" />
        <button type="submit" className="rounded bg-black p-2 text-white">Create</button>
      </form>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </main>
  );
}
