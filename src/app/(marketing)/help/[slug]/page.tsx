import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { helpBySlug, HELP_ARTICLES } from "@/lib/marketing/help";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => HELP_ARTICLES.map((a) => ({ slug: a.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = helpBySlug((await params).slug);
  return article ? { title: article.title, description: article.intro, alternates: { canonical: `/help/${article.slug}` } } : {};
}

export default async function HelpArticlePage({ params }: Props) {
  const article = helpBySlug((await params).slug);
  if (!article) notFound();
  return (
    <div className="wash">
    <div className="wrap grid gap-12 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <article className="max-w-2xl">
        <p>
          <Link href="/help" className="link">Help centre</Link>
        </p>
        <h1 className="mt-4 text-[2rem] sm:text-5xl">{article.title}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{article.intro}</p>
        <ol className="mt-10">
          {article.steps.map((s, i) => (
            <li key={s.title} className="relative grid grid-cols-[3.5rem_1fr] gap-4 pb-6 last:pb-0">
              {i < article.steps.length - 1 && <span aria-hidden className="absolute top-14 bottom-0 left-[1.625rem] w-1 rounded-full bg-sky" />}
              <span className="relative">
                <span aria-hidden className="grid size-14 place-items-center rounded-2xl bg-tint text-direct"><s.icon className="size-6" /></span>
                <span aria-hidden className="absolute -top-1 -right-1 grid size-6 place-items-center rounded-full border-2 border-white bg-direct text-xs font-bold text-white">{i + 1}</span>
              </span>
              <div className="card p-5">
                <h2 className="text-xl">{s.title}</h2>
                <p className="mt-1.5 leading-relaxed text-muted-foreground">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        {article.notes.length > 0 && (
          <div className="mt-4 rounded-2xl bg-[#fdf0c9] p-6">
            <h2 className="text-xl">Good to know</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">{article.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
        )}
      </article>
      <nav aria-label="More help" className="lg:pt-16">
        <h2 className="text-lg">More guides</h2>
        <ul className="mt-3">
          {HELP_ARTICLES.filter((a) => a.slug !== article.slug).map((a) => (
            <li key={a.slug} className="border-t border-border">
              <Link href={`/help/${a.slug}`} className="flex min-h-12 items-center font-medium hover:text-primary">{a.title}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
    </div>
  );
}
