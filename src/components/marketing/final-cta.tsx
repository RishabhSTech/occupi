import Link from "next/link";
import { PRIMARY_CTA } from "./cta";

export function FinalCta({ title = "Run your stays like a big brand.", body = "Start with one home for free. Add the rest when it has earned its place." }: { title?: string; body?: string }) {
  return (
    <section className="wrap py-16 sm:py-24">
      <div className="flex flex-col items-start justify-between gap-8 rounded-3xl bg-marigold p-8 text-ink sm:p-12 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-3xl sm:text-[2.75rem]">{title}</h2>
          <p className="mt-3 max-w-xl text-lg">{body}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/signin" className={`${PRIMARY_CTA} !bg-ink !text-white`}>Start free</Link>
          <Link href="/contact" className="btn btn-lg border-ink text-ink hover:bg-ink/5">Talk to us</Link>
        </div>
      </div>
    </section>
  );
}
