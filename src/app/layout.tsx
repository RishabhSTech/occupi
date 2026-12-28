import type { Metadata, Viewport } from "next";
import { Anek_Latin, Mukta, Newsreader } from "next/font/google";
import "./globals.css";

// Occupi's type is Anek (headings) and Mukta (text), both drawn by Ek Type in Mumbai; both carry the rupee sign.
const heading = Anek_Latin({ variable: "--font-heading-sans", subsets: ["latin", "latin-ext"], axes: ["wdth"], display: "swap" });
const body = Mukta({ variable: "--font-body-sans", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], display: "swap" });
// The serif of a host's own booking site. Loaded here (not in the site layout) so that portalled UI
// such as the date picker, which renders outside the page wrapper, uses the same fonts.
const display = Newsreader({ variable: "--font-display-serif", subsets: ["latin"], axes: ["opsz"], style: ["normal", "italic"], display: "swap", preload: false });

export const metadata: Metadata = { title: "Occupi", description: "Bookings from your email, one calendar, and your own booking site. Made for homestay and villa hosts in India." };
export const viewport: Viewport = { themeColor: "#083a2b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${heading.variable} ${body.variable}`}>
      <body className="min-h-screen bg-white text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
