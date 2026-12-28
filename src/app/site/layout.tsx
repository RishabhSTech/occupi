import type { Metadata } from "next";
import Link from "next/link";
import { OccupiMark } from "@/components/site/occupi-mark";
import { brandStyle, getSiteOrg } from "@/lib/site/context";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { branding } = await getSiteOrg();
  return { title: branding.name, description: branding.tagline || `Stay with ${branding.name}` };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { branding } = await getSiteOrg();
  const wa = branding.whatsapp.replace(/\D/g, "");
  return (
    <div className="site-theme flex min-h-screen flex-col" style={brandStyle(branding.brandColor)}>
      <header className="sticky top-0 z-50 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="font-heading text-lg text-foreground">
            {branding.name}
          </Link>
          {wa && (
            <a href={`https://wa.me/${wa}`} rel="noopener noreferrer" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
              WhatsApp the host
            </a>
          )}
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-border bg-muted/40">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground sm:px-6">
          <div>
            <p className="font-medium text-foreground">{branding.name}</p>
            {(branding.contactPhone || branding.contactEmail) && (
              <p className="mt-1">{[branding.contactPhone, branding.contactEmail].filter(Boolean).join(" · ")}</p>
            )}
          </div>
          {branding.showBadge && (
            <span className="flex items-center gap-2 text-xs">
              <OccupiMark />
              Powered by Occupi
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
