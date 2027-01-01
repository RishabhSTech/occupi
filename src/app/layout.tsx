import type { Metadata, Viewport } from "next";
import { DM_Sans, DM_Serif_Display, Newsreader } from "next/font/google";
import "./globals.css";

// Occupi's type: DM Sans for everything, DM Serif Display italic for the accent half of a headline.
const sans = DM_Sans({ variable: "--font-body-sans", subsets: ["latin", "latin-ext"], display: "swap" });
const accent = DM_Serif_Display({ variable: "--font-accent-serif", subsets: ["latin"], weight: "400", style: "italic", display: "swap" });
// The serif of a host's own booking site. Loaded here (not in the site layout) so that portalled UI
// such as the date picker, which renders outside the page wrapper, uses the same fonts.
const display = Newsreader({ variable: "--font-display-serif", subsets: ["latin"], axes: ["opsz"], style: ["normal", "italic"], display: "swap", preload: false });

export const metadata: Metadata = { title: "Occupi", description: "One calendar and your own booking site, with bookings read from your email on Pro. Made for homestay and villa hosts in India." };
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${sans.variable} ${accent.variable}`}>
      <body className="min-h-screen bg-white text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
