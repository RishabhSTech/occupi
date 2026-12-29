import Link from "next/link";
import { FEATURES } from "./content";

export function Features({ heading = "Everything for one home or ten", exclude }: { heading?: string; exclude?: string }) {
  const list = FEATURES.filter((f) => f.slug !== exclude);
  return (
    <section aria-labelledby="feat-title" className="mx-auto max-w-6xl px-4 py-16">
      <h2 id="feat-title" className="text-3xl sm:text-4xl">{heading}</h2>
      <ul className="mt-8 grid md:grid-cols-2 md:gap-x-12">
        {list.map((f) => (
          <li key={f.slug} className="border-t border-border">
            <Link href={`/features/${f.slug}`} className="group flex gap-4 py-5">
              <f.icon className="mt-1 size-6 shrink-0 text-primary" aria-hidden />
              <span>
                <span className="block text-lg font-semibold group-hover:underline">{f.name}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{f.summary}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
