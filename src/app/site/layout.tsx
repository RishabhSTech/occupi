import type { Metadata } from "next";
import { GuestFooter } from "@/components/site/guest/footer";
import { GuestHeader } from "@/components/site/guest/header";
import { testLabelsHidden } from "@/lib/onboarding/demo-labels";
import { brandStyle, getSiteBase, getSiteHomes, getSiteOrg } from "@/lib/site/context";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { branding } = await getSiteOrg();
  return { title: branding.name, description: branding.tagline || `Stay with ${branding.name}` };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { branding } = await getSiteOrg();
  const base = await getSiteBase();
  const homes = await getSiteHomes();
  const previewing = homes.some((h) => h.isSample) && !(await testLabelsHidden());
  return (
    <div className="site-theme flex min-h-screen flex-col" style={brandStyle(branding.brandColor)}>
      <GuestHeader name={branding.name} whatsapp={branding.whatsapp} home={base || "/"} hasHomes={homes.length > 0} />
      <div className="flex-1">{children}</div>
      {previewing && (
        <p role="status" className="glass-strong fixed bottom-24 left-2 z-30 max-w-xs rounded-2xl px-4 py-2 text-sm text-foreground lg:bottom-4 lg:left-4">
          Your preview: guests do not see the sample homes.
        </p>
      )}
      <GuestFooter branding={branding} homes={homes} base={base} />
    </div>
  );
}
