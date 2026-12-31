import type { Metadata, Viewport } from "next";
import { PlatformShell } from "@/components/platform/shell";
import { needsYou } from "@/lib/platform/insights";
import { myOrganizations } from "@/lib/tenancy/my-organizations";
import { loadPanel } from "./load";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Super admin", robots: { index: false, follow: false } };
export const viewport: Viewport = { viewportFit: "cover" };

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const { userId, email, data } = await loadPanel();
  const mine = await myOrganizations(userId);
  return (
    <PlatformShell email={email} sample={data.sample} mine={mine.map(({ slug, name }) => ({ slug, name }))} needCount={needsYou(data).length} tourKey={`occupi.platform.tour.v1:${userId}`}>
      {children}
    </PlatformShell>
  );
}
