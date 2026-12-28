import Link from "next/link";
import { Wordmark } from "@/components/site/occupi-mark";

export default function NotFound() {
  return (
    <main className="oc-theme grid min-h-screen place-items-center bg-mist p-6">
      <div className="max-w-md">
        <Wordmark />
        <h1 className="mt-8 text-4xl sm:text-5xl">No one is staying at this address</h1>
        <p className="mt-4 text-lg">The page you asked for does not exist, or it has moved.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/" className="btn btn-primary">Go to the home page</Link>
          <Link href="/help" className="btn btn-secondary">Open help</Link>
        </div>
      </div>
    </main>
  );
}
