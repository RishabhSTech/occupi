import Link from "next/link";
import { OccupiMark, Wordmark } from "@/components/site/occupi-mark";

export default function NotFound() {
  return (
    <main className="oc-theme grid min-h-screen place-items-center bg-mist p-6">
      <div className="max-w-md">
        <Wordmark />
        <div aria-hidden className="mt-8 flex items-center gap-2">
          <span className="grid size-20 place-items-center rounded-full bg-white"><OccupiMark className="size-12" /></span>
          <span className="h-2.5 w-16 rounded-full bg-direct" />
          <span className="size-2.5 rounded-full bg-direct" />
          <span className="size-2.5 rounded-full bg-direct/60" />
          <span className="grid size-20 place-items-center rounded-full border-4 border-dashed border-input font-heading text-3xl font-bold text-muted-foreground">?</span>
        </div>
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
