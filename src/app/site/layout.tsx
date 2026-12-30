import type { Metadata } from "next";
import Link from "next/link";
import { OccupiMark } from "@/components/site/occupi-mark";
import { brandStyle, getSiteBase, getSiteOrg } from "@/lib/site/context";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { branding } = await getSiteOrg();
  return { title: branding.name, description: branding.tagline || `Stay with ${branding.name}` };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { branding } = await getSiteOrg();
  const base = await getSiteBase();
  const wa = branding.whatsapp.replace(/\D/g, "");
  return (
    <div className="site-theme flex min-h-screen flex-col" style={brandStyle(branding.brandColor)}>
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-18 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href={base || "/"} className="font-display min-w-0 truncate text-2xl text-foreground">
            {branding.name}
          </Link>
          {wa && (
            <a href={`https://wa.me/${wa}`} rel="noopener noreferrer" className="btn btn-primary shrink-0">
              WhatsApp the host
            </a>
          )}
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-border bg-muted/60 pb-24 lg:pb-0">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-end justify-between gap-6 px-4 py-10 sm:px-6">
          <div>
            <p className="font-display text-2xl text-foreground">{branding.name}</p>
            <p className="mt-2 flex flex-col gap-1 text-foreground">
              {branding.contactPhone && <a href={`tel:${branding.contactPhone}`} className="hover:underline">{branding.contactPhone}</a>}
              {branding.contactEmail && <a href={`mailto:${branding.contactEmail}`} className="hover:underline">{branding.contactEmail}</a>}
            </p>
          </div>
          {branding.showBadge && (
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <OccupiMark />
              Powered by Occupi
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
