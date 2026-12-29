import type { Metadata } from "next";
import Link from "next/link";
import { Faq } from "@/components/marketing/faq";
import { IconDisc } from "@/components/marketing/infographics";
import { HELP_ARTICLES } from "@/lib/marketing/help";

export const metadata: Metadata = { title: "Help centre", description: "Connect your booking email, link calendars, publish a home and answer requests in Occupi.", alternates: { canonical: "/help" } };

export default function HelpPage() {
  return (
    <>
      <div className="bg-mist">
        <div className="wrap py-14 sm:py-20">
          <h1 className="text-4xl sm:text-6xl">Help centre</h1>
          <p className="mt-4 max-w-xl text-lg">Short, step by step.</p>
        </div>
      </div>
      <ul className="wrap grid gap-4 py-12 sm:grid-cols-2 lg:grid-cols-3">
        {HELP_ARTICLES.map((a) => (
          <li key={a.slug}>
            <Link href={`/help/${a.slug}`} className="flex h-full flex-col items-center gap-4 rounded-3xl border border-border p-7 text-center hover:border-primary">
              <IconDisc icon={a.icon} tone="direct" size="lg" />
              <span className="font-heading text-xl leading-snug font-semibold">{a.title}</span>
              <span aria-hidden className="flex gap-1.5">
                {a.steps.map((s) => <span key={s.title} className="h-1.5 w-7 rounded-full bg-sky" />)}
              </span>
              <span className="text-sm text-muted-foreground">{a.steps.length} steps</span>
            </Link>
          </li>
        ))}
      </ul>
      <Faq />
      <p className="wrap pb-16 text-lg">
        Still stuck? <Link href="/contact" className="link">Contact us</Link>.
      </p>
    </>
  );
}
