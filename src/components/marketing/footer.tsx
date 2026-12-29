import Link from "next/link";
import { Wordmark } from "@/components/site/occupi-mark";
import { FEATURES } from "@/lib/marketing/features";
import { HELP_ARTICLES } from "@/lib/marketing/help";

export function MarketingFooter() {
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  const columns = [
    { title: "Product", links: [...FEATURES.map((f) => ({ href: `/features/${f.slug}`, label: f.name })), { href: "/pricing", label: "Pricing" }] },
    { title: "Help", links: [{ href: "/help", label: "Help centre" }, ...HELP_ARTICLES.map((a) => ({ href: `/help/${a.slug}`, label: a.short }))] },
    { title: "Occupi", links: [{ href: "/about", label: "About" }, { href: "/contact", label: "Contact" }, { href: "/privacy", label: "Your data" }, { href: "/signin", label: "Sign in" }] },
  ];
  return (
    <footer className="border-t border-border bg-muted">
      <div className="wrap grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="max-w-xs">
          <Wordmark />
          <p className="mt-4 text-muted-foreground">Bookings, calendar and a booking website for homestay and villa hosts in India.</p>
          {support && (
            <a className="mt-4 inline-block font-semibold text-direct underline-offset-4 hover:underline" href={`mailto:${support}`}>
              {support}
            </a>
          )}
        </div>
        {columns.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="text-sm font-bold tracking-wider uppercase">{c.title}</h2>
            <ul className="mt-3 flex flex-col gap-1">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-flex min-h-8 items-center text-muted-foreground hover:text-direct">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-border">
        <p className="wrap py-5 text-sm text-muted-foreground">Airbnb, Booking.com and Agoda are trademarks of their owners. Occupi is not affiliated with them.</p>
      </div>
    </footer>
  );
}
