import Link from "next/link";
import { PRIMARY_CTA, SECONDARY_CTA } from "./cta";

export function FinalCta({ title = "See every booking", accent = "in one calendar", body = "Set up free. Your first property is free for a month once live." }: { title?: string; accent?: string; body?: string }) {
  return (
    <section className="wrap py-16 sm:py-24">
      <div className="wash rounded-[2rem] border border-border bg-white px-6 py-14 text-center sm:py-20">
        <h2 className="mx-auto max-w-2xl text-[2rem] sm:text-5xl">{title} <span className="accent">{accent}</span></h2>
        <p className="mt-4 text-lg text-muted-foreground">{body}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/signin" className={PRIMARY_CTA}>Get started</Link>
          <Link href="/contact" className={SECONDARY_CTA}>Talk to us</Link>
        </div>
      </div>
    </section>
  );
}
