import type { Metadata } from "next";
import Link from "next/link";
import { Faq } from "@/components/marketing/faq";
import { ArrowRight, LifeBuoy } from "lucide-react";
import { FinalCta } from "@/components/marketing/final-cta";
import { PageHero } from "@/components/marketing/kit";
import { HELP_ARTICLES } from "@/lib/marketing/help";

export const metadata: Metadata = { title: "Help centre", description: "Connect your booking email, link calendars, publish a home and answer requests in Occupi.", alternates: { canonical: "/help" } };

export default function HelpPage() {
  return (
    <>
      <PageHero pill="Help centre" icon={<LifeBuoy aria-hidden className="size-4" />} title="How can we" accent="help you?" intro="Short guides, one step at a time." primary={null}>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HELP_ARTICLES.map((a) => (
            <li key={a.slug}>
              <Link href={`/help/${a.slug}`} className="card group flex h-full flex-col p-7 hover:border-direct">
                <span aria-hidden className="grid size-12 place-items-center rounded-xl bg-tint text-direct"><a.icon className="size-6" /></span>
                <span className="mt-5 text-xl leading-snug font-bold">{a.title}</span>
                <span className="mt-auto flex items-center gap-2 pt-5 text-sm font-semibold text-direct">{a.steps.length} steps <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" /></span>
              </Link>
            </li>
          ))}
        </ul>
      </PageHero>
      <Faq />
      <FinalCta title="Still stuck?" accent="Talk to us" body="Tell us where you got to." />
    </>
  );
}
