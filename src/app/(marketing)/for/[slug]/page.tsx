import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClosingCta } from "@/components/marketing/closing-cta";
import { AUDIENCES, FEATURES } from "@/components/marketing/content";
import { PageIntro } from "@/components/marketing/page-intro";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => AUDIENCES.map((a) => ({ slug: a.slug }));
const find = async (params: Props["params"]) => {
  const { slug } = await params;
  return AUDIENCES.find((a) => a.slug === slug);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await find(params);
  return a ? { title: `${a.title} | Occupi`, description: a.lead } : {};
}

export default async function AudiencePage({ params }: Props) {
  const a = await find(params);
  if (!a) notFound();
  return (
    <>
      <PageIntro title={a.title} lead={a.lead} />
      <section aria-labelledby="needs" className="mx-auto max-w-4xl px-4 py-16">
        <h2 id="needs" className="text-3xl">Sound familiar?</h2>
        <ul className="mt-6">
          {a.needs.map(([t, d]) => (
            <li key={t} className="grid gap-1 border-t border-border py-5 sm:grid-cols-2 sm:gap-8">
              <h3 className="text-lg font-semibold">{t}</h3><p className="text-muted-foreground">{d}</p>
            </li>
          ))}
        </ul>
        <h2 className="mt-12 text-3xl">Start with these</h2>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {a.features.map((slug) => FEATURES.find((f) => f.slug === slug)!).map((f) => (
            <li key={f.slug}><Link href={`/features/${f.slug}`} className="flex min-h-14 items-center gap-3 rounded-xl bg-muted px-4 font-semibold hover:underline"><f.icon className="size-5 text-primary" aria-hidden />{f.name}</Link></li>
          ))}
        </ul>
        <p className="mt-6"><Link href="/pricing" className="font-semibold text-primary underline">See what it costs</Link></p>
      </section>
      <ClosingCta />
    </>
  );
}
