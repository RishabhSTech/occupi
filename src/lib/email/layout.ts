/**
 * The one shell every HTML email uses: header, icon, headline, content, button, footer. Ported from
 * the LKHS emails. Built with tables and inline styles because mail apps drop most CSS.
 * Every string passed in is escaped here, so callers never build HTML from what people typed.
 */

export const EMAIL_COLORS = {
  blue: "#1e55d6",
  ink: "#1a1d26",
  page: "#f3f5fa",
  muted: "#f4f6fb",
  mutedFg: "#5b6b82",
  border: "#e3e8f1",
  gold: "#b7791f",
  red: "#b3261e",
} as const;

const C = EMAIL_COLORS;
// Single-quoted: this string sits inside double-quoted style="" attributes.
const FONT = `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`;
const MONO = `'SFMono-Regular', Consolas, Menlo, monospace`;

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** White or dark text, whichever can be read on this background. */
export function textOn(background: string): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(background)?.[1];
  if (!hex) return "#ffffff";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 160 ? C.ink : "#ffffff";
}

const safeColor = (color: string | undefined) => (color && /^#[0-9a-f]{6}$/i.test(color) ? color : C.blue);
const webLink = (url: string) => (/^https?:\/\//i.test(url) ? url : "");

export type DetailCell = { label: string; value: string; sub?: string };

/** The two-up grid of facts used in booking emails. */
export function detailGrid(cells: DetailCell[]): string {
  const rows: string[] = [];
  for (let i = 0; i < cells.length; i += 2) {
    const pair = cells.slice(i, i + 2).map(
      (cell) => `
        <td style="padding:0 12px 20px 0;vertical-align:top;width:50%;">
          <p style="margin:0;font-size:10px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:${C.mutedFg};">${escapeHtml(cell.label)}</p>
          <p style="margin:4px 0 0;font-size:14px;line-height:1.4;font-weight:500;color:${C.ink};">${escapeHtml(cell.value)}</p>
          ${cell.sub ? `<p style="margin:2px 0 0;font-size:12px;color:${C.mutedFg};">${escapeHtml(cell.sub)}</p>` : ""}
        </td>`,
    );
    if (pair.length === 1) pair.push(`<td style="width:50%;"></td>`);
    rows.push(`<tr>${pair.join("")}</tr>`);
  }
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;border-top:1px solid ${C.border};padding-top:20px;">${rows.join("")}</table>`;
}

/** Soft rounded box for an aside. */
export function callout(text: string): string {
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;background-color:${C.muted};border-radius:8px;">
      <tr><td style="padding:14px 16px;font-size:13px;line-height:1.6;color:${C.mutedFg};">${escapeHtml(text)}</td></tr>
    </table>`;
}

/** Property name and place on the left, booking ID on the right. */
export function propertyRow(name: string, place: string, code: string): string {
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="vertical-align:top;">
          <p style="margin:0;font-size:19px;font-weight:600;color:${C.ink};">${escapeHtml(name)}</p>
          ${place ? `<p style="margin:4px 0 0;font-size:13px;color:${C.mutedFg};">${escapeHtml(place)}</p>` : ""}
        </td>
        <td align="right" style="vertical-align:top;">
          <table role="presentation" cellpadding="0" cellspacing="0" style="background-color:${C.muted};border-radius:8px;">
            <tr><td style="padding:8px 14px;text-align:right;">
              <p style="margin:0;font-size:9px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:${C.mutedFg};">Booking ID</p>
              <p style="margin:2px 0 0;font-size:13px;font-weight:500;font-family:${MONO};color:${C.ink};white-space:nowrap;">${escapeHtml(code)}</p>
            </td></tr>
          </table>
        </td>
      </tr>
    </table>`;
}

export function photo(url: string, alt: string): string {
  if (!/^https:\/\//i.test(url)) return "";
  return `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" width="536" style="width:100%;max-width:536px;height:auto;border-radius:10px;display:block;margin-bottom:20px;border:0;" />`;
}

/** The sign-in code, large and spaced out. */
export function codeBox(code: string): string {
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
      <tr><td align="center" style="background-color:${C.muted};border-radius:8px;padding:20px;">
        <p style="margin:0;font-size:32px;font-weight:700;letter-spacing:0.35em;color:${C.ink};font-family:${MONO};">${escapeHtml(code)}</p>
      </td></tr>
    </table>`;
}

/** Text as it was written, line breaks kept. */
export function paragraph(text: string): string {
  return `<p style="margin:0;font-size:14px;line-height:1.7;color:${C.ink};white-space:pre-line;">${escapeHtml(text).replace(/\n/g, "<br />")}</p>`;
}

export type EmailBrand = {
  /** Shown in the header when there is no logo, and used as its alt text. */
  name: string;
  /** Public https address of a logo. */
  logoUrl?: string;
  color?: string;
};

export function renderEmail(opts: {
  brand: EmailBrand;
  /** A character or HTML entity for the round badge. Fixed by the template, never user input. */
  icon: string;
  iconColor?: string;
  headline: string;
  subhead?: string;
  /** Built from the helpers above. */
  body?: string;
  button?: { label: string; url: string };
  footer: string[];
  /** Small last line, e.g. "Sent with Occupi". */
  note?: string;
}): string {
  const accent = safeColor(opts.brand.color);
  const badge = safeColor(opts.iconColor ?? opts.brand.color);
  const header = opts.brand.logoUrl
    ? `<img src="${escapeHtml(opts.brand.logoUrl)}" alt="${escapeHtml(opts.brand.name)}" width="140" style="width:140px;height:auto;display:block;border:0;" />`
    : `<p style="margin:0;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:${C.ink};">${escapeHtml(opts.brand.name)}</p>`;
  const url = opts.button ? webLink(opts.button.url) : "";
  const button = opts.button && url
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px;">
        <tr><td style="border-radius:8px;background-color:${accent};">
          <a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:${textOn(accent)};text-decoration:none;font-family:${FONT};">${escapeHtml(opts.button.label)}</a>
        </td></tr>
      </table>`
    : "";

  return `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
  <body style="margin:0;padding:0;background-color:${C.page};font-family:${FONT};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${C.page};padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid ${C.border};">
          <tr><td style="height:4px;background-color:${accent};font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr><td align="center" style="padding:20px 32px;border-bottom:1px solid ${C.border};">${header}</td></tr>
          <tr><td align="center" style="padding:40px 32px 24px;">
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
              <tr><td width="56" height="56" align="center" valign="middle" style="background-color:${badge};border-radius:999px;font-size:24px;line-height:56px;color:${textOn(badge)};font-weight:700;">${opts.icon}</td></tr>
            </table>
            <h1 style="margin:20px 0 0;font-size:26px;line-height:1.25;font-weight:600;color:${C.ink};letter-spacing:-0.02em;font-family:${FONT};">${escapeHtml(opts.headline)}</h1>
            ${opts.subhead ? `<p style="margin:10px 0 0;font-size:15px;line-height:1.5;color:${C.mutedFg};">${escapeHtml(opts.subhead)}</p>` : ""}
          </td></tr>
          <tr><td style="padding:0 32px 24px;">${opts.body ?? ""}${button}</td></tr>
          <tr><td style="padding:24px 32px 28px;border-top:1px solid ${C.border};">
            ${opts.footer.map((line, i) => `<p style="margin:${i ? "4px" : "0"} 0 0;font-size:13px;color:${C.mutedFg};${i ? "" : `font-weight:600;`}">${escapeHtml(line)}</p>`).join("")}
            ${opts.note ? `<p style="margin:16px 0 0;font-size:11px;color:${C.mutedFg};">${escapeHtml(opts.note)}</p>` : ""}
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}
