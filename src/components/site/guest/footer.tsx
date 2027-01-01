import Link from "next/link";
import { OccupiMark } from "@/components/site/occupi-mark";
import type { PublicBranding, PublicPropertyCard } from "@/lib/site/public";
import { contactLinks } from "./contact";

export function GuestFooter({ branding, homes, base }: { branding: PublicBranding; homes: PublicPropertyCard[]; base: string }) {
  const contacts = contactLinks(branding);
  return (
    <footer className="deep pb-24 lg:pb-0">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-16 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="font-display text-xl">{branding.name}</p>
          {branding.tagline && <p className="mt-2 max-w-sm text-sm text-white/70">{branding.tagline}</p>}
        </div>
        {homes.length > 0 && (
          <div>
            <h2 className="text-base">Homes</h2>
            <ul className="mt-4 space-y-2 text-sm text-white/75">
              {homes.slice(0, 8).map((home) => (
                <li key={home.slug}>
                  <Link href={`${base}/p/${home.slug}`} className="hover:text-white hover:underline">{home.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {contacts.length > 0 && (
          <div>
            <h2 className="text-base">Talk to the host</h2>
            <ul className="mt-4 space-y-2 text-sm text-white/75">
              {contacts.map((c) => (
                <li key={c.href}>
                  <a href={c.href} rel={c.external ? "noopener noreferrer" : undefined} className="break-words hover:text-white hover:underline">{c.label}</a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {branding.showBadge && (
        <p className="mx-auto flex w-full max-w-6xl items-center gap-2 border-t border-white/15 px-4 py-6 text-sm text-white/60 sm:px-6">
          <span className="grid size-8 place-items-center rounded-full bg-white"><OccupiMark /></span>
          Powered by Occupi
        </p>
      )}
    </footer>
  );
}
