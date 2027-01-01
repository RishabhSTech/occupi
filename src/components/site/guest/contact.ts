import type { PublicBranding } from "@/lib/site/public";

export const waLink = (whatsapp: string) => {
  let digits = whatsapp.replace(/\D/g, "");
  // wa.me needs the country code. A bare Indian mobile number (with or without its leading 0) gets 91.
  if (!whatsapp.trim().startsWith("+") && /^0?[6-9]\d{9}$/.test(digits)) digits = `91${digits.slice(-10)}`;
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
