import { Bricolage_Grotesque } from "next/font/google";
import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingHeader } from "@/components/marketing/header";
import { StickyCta } from "@/components/marketing/sticky-cta";
import "./marketing.css";

const headline = Bricolage_Grotesque({ variable: "--font-mk-heading", subsets: ["latin"], display: "swap" });

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`admin-theme mk ${headline.variable} min-h-screen`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2">Skip to content</a>
      <MarketingHeader />
      <main id="main">{children}</main>
      <MarketingFooter />
      <StickyCta />
    </div>
  );
}
