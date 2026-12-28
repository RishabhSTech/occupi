import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Occupi</h1>
      <p>Run your stays like a big brand.</p>
      <Link className="underline" href="/signin">Sign in or get started</Link>
    </main>
  );
}
