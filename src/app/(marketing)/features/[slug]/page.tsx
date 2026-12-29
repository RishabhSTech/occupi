import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClosingCta } from "@/components/marketing/closing-cta";
import { FEATURES } from "@/components/marketing/content";
import { Features } from "@/components/marketing/features";
import { PageIntro } from "@/components/marketing/page-intro";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => FEATURES.map((f) => ({ slug: f.slug }));
const find = async (params: Props["params"]) => {
  const { slug } = await params;
  return FEATURES.find((f) => f.slug === slug);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = await find(params);
  return f ? { title: `${f.name} | Occupi`, description: f.summary } : {};
}

export default async function FeaturePage({ params }: Props) {
  const f = await find(params);
  if (!f) notFound();
  return (
    <>
      <PageIntro title={f.title} lead={f.lead} />
      <section aria-label="How it helps" className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-[1.4fr_1fr]">
        <dl>
          {f.points.map(([t, d]) => (
            <div key={t} className="border-t border-border py-5">
              <dt><h2 className="text-xl font-semibold">{t}</h2></dt>
              <dd className="mt-1 text-muted-foreground">{d}</dd>
            </div>
          ))}
        </dl>
        <div>
          <figure className="rounded-2xl bg-muted p-5">
            <f.icon className="size-7 text-primary" aria-hidden />
            <ul className="mt-4 flex flex-col gap-2">{f.example.map((l) => <li key={l} className="rounded-lg border border-border bg-card px-3 py-2 text-sm">{l}</li>)}</ul>
            <figcaption className="mt-3 text-xs text-muted-foreground">Example with sample data.</figcaption>
          </figure>
          <h2 className="mt-8 text-lg font-semibold">Good to know</h2>
          <ul className="mt-2 list-disc pl-5 text-sm text-muted-foreground">{f.limits.map((l) => <li key={l} className="py-1">{l}</li>)}</ul>
        </div>
      </section>
      <Features heading="The rest of Occupi" exclude={f.slug} />
      <ClosingCta />
    </>
  );
}
