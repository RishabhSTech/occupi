import type { Metadata } from "next";
import { Inter, Instrument_Sans, Newsreader } from "next/font/google";
import "./globals.css";

// Fonts of the public sites. Loaded here (not in the site layout) so that portalled UI such as the
// date picker, which renders outside the page wrapper, uses them too.
const display = Newsreader({ variable: "--font-display-serif", subsets: ["latin"], axes: ["opsz"], style: ["normal", "italic"], display: "swap", preload: false });
const heading = Instrument_Sans({ variable: "--font-heading-sans", subsets: ["latin"], display: "swap", preload: false });
const body = Inter({ variable: "--font-body-sans", subsets: ["latin"], display: "swap", preload: false });

export const metadata: Metadata = { title: "Occupi", description: "Run your stays like a big brand." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${heading.variable} ${body.variable}`}>
      <body className="min-h-screen bg-white text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
