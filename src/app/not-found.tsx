import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-3xl font-semibold">That page is not here</h1>
      <p className="text-neutral-600">The link may be old or mistyped.</p>
      <Link href="/" className="inline-flex h-11 items-center rounded-lg bg-[#1f6f5c] px-4 font-semibold text-white">Go to the home page</Link>
    </main>
  );
}
