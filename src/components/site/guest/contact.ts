import type { PublicBranding } from "@/lib/site/public";

export const waLink = (whatsapp: string) => {
  const digits = whatsapp.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : null;
};

/** The ways to reach the host that they have actually filled in. */
export function contactLinks(b: PublicBranding) {
  const wa = waLink(b.whatsapp);
  return [
    wa ? { href: wa, label: "Message on WhatsApp", external: true } : null,
    b.contactPhone ? { href: `tel:${b.contactPhone}`, label: `Call ${b.contactPhone}`, external: false } : null,
    b.contactEmail ? { href: `mailto:${b.contactEmail}`, label: b.contactEmail, external: false } : null,
  ].filter((l) => l !== null);
}
