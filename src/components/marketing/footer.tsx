import Link from "next/link";
import { FEATURE_LINKS } from "./links";

const COLUMNS: { title: string; links: readonly (readonly [string, string])[] }[] = [
  { title: "Features", links: FEATURE_LINKS },
  { title: "For you", links: [["/for/solo-hosts", "Solo hosts"], ["/for/managers", "Property managers"], ["/pricing", "Pricing"]] },
  { title: "Company", links: [["/about", "About"], ["/contact", "Contact"], ["/help", "Help"]] },
  { title: "Legal", links: [["/privacy", "Privacy"], ["/terms", "Terms"]] },
];

export function MarketingFooter() {
  return (
    <footer className="bg-[#14231f] pb-24 text-white lg:pb-0">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 text-sm sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <p className="font-[family-name:var(--font-mk-heading)] text-xl font-bold">Occupi</p>
          <p className="mt-2 text-white/75">Booking software for homestay and villa hosts in India.</p>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="font-semibold">{c.title}</p>
            <ul className="mt-2">
              {c.links.map(([href, label]) => <li key={href}><Link href={href} className="flex min-h-9 items-center text-white/75 hover:text-white">{label}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
