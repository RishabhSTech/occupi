import Link from "next/link";
import { PRIMARY_CTA, SECONDARY_CTA } from "./cta";

export function Hero() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-10 pt-14 text-center sm:pt-20">
      <p className="mx-auto inline-flex rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">For homestay and villa hosts in India</p>
      <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-semibold leading-tight sm:text-6xl">
        Run your stays <span className="font-[family-name:var(--font-display-serif)] italic">like a big brand.</span>
      </h1>
      <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
        Bookings from your email land on one calendar. Dates block everywhere else. Your own booking site takes direct bookings, and you keep 100% of them.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/signin" className={PRIMARY_CTA}>Start free</Link>
        <Link href="/pricing" className={SECONDARY_CTA}>See pricing</Link>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Free for one property. No card needed.</p>
    </section>
  );
}
