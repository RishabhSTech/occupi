import type { Metadata } from "next";
import Link from "next/link";
import { Faq } from "@/components/marketing/faq";
import { HELP_ARTICLES } from "@/lib/marketing/help";

export const metadata: Metadata = { title: "Help centre", description: "Connect your booking email, link calendars, publish a home and answer requests in Occupi.", alternates: { canonical: "/help" } };

export default function HelpPage() {
  return (
    <>
      <div className="bg-mist">
        <div className="wrap py-14 sm:py-20">
          <h1 className="text-4xl sm:text-6xl">Help centre</h1>
          <p className="mt-4 max-w-xl text-lg">Short guides for the jobs you do once, and the ones you do every day.</p>
        </div>
      </div>
      <ul className="wrap py-10">
        {HELP_ARTICLES.map((a) => (
          <li key={a.slug} className="border-b border-border">
            <Link href={`/help/${a.slug}`} className="grid gap-1 py-6 hover:text-primary md:grid-cols-[1fr_1.4fr] md:gap-8">
              <span className="font-heading text-2xl font-semibold">{a.title}</span>
              <span className="text-lg text-muted-foreground">{a.intro}</span>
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
