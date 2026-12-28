import type { Metadata } from "next";
import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingHeader } from "@/components/marketing/header";
import { marketingUrl } from "@/lib/marketing/url";

export const metadata: Metadata = {
  metadataBase: marketingUrl(),
  title: { template: "%s | Occupi", default: "Occupi: bookings, calendar and your own booking site" },
  openGraph: { siteName: "Occupi", type: "website", locale: "en_IN" },
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="oc-theme min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-marigold focus:px-4 focus:py-2 focus:font-semibold">
        Skip to content
      </a>
      <MarketingHeader />
      <main id="main">{children}</main>
      <MarketingFooter />
    </div>
  );
}
