import QRCode from "qrcode";

export function siteUrlFor(slug: string): string {
  const root = process.env.APP_ROOT_DOMAIN ?? "";
  return `${root.includes("localhost") ? "http" : "https"}://${slug}.${root}`;
}

/** A QR code as SVG markup (no image file, prints sharply at any size). */
export function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
}

export function whatsappShareText(businessName: string, url: string): string {
  return `Book ${businessName} directly, no middleman fees: ${url}`;
}
