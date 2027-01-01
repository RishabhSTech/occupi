/** Emails from Occupi itself: sign-in codes, alerts to hosts, and notes to the Occupi team. */
import { codeBox, EMAIL_COLORS, paragraph, renderEmail } from "./layout";
import { appUrl } from "./site-url";

export type RenderedEmail = { subject: string; text: string; html: string };

const occupi = () => ({ name: "Occupi", logoUrl: appUrl("/email/occupi-logo.png"), color: EMAIL_COLORS.blue });

export function signInCodeEmail(code: string, ttlMinutes: number): RenderedEmail {
  return {
    subject: "Your Occupi sign-in code",
    text: `Your sign-in code is ${code}. It expires in ${ttlMinutes} minutes.`,
    html: renderEmail({
      brand: occupi(),
      icon: "&#128274;",
      headline: "Your sign-in code",
      subhead: "Use this code to finish signing in to Occupi.",
      body: codeBox(code) + `<p style="margin:16px 0 0;font-size:13px;color:${EMAIL_COLORS.mutedFg};text-align:center;">This code expires in ${ttlMinutes} minutes. If you didn&rsquo;t ask for it, you can ignore this email.</p>`,
      footer: ["Occupi"],
    }),
  };
}

export type AlertSeverity = "INFO" | "WARNING" | "CRITICAL";

const SEVERITY: Record<AlertSeverity, { color: string; label: string }> = {
  INFO: { color: EMAIL_COLORS.blue, label: "For you to look at" },
  WARNING: { color: EMAIL_COLORS.gold, label: "Needs your attention" },
  CRITICAL: { color: EMAIL_COLORS.red, label: "Urgent" },
};

/** An alert to a host about their own business. `path` opens the screen that deals with it. */
export function alertEmail(alert: { title: string; body: string; severity?: AlertSeverity; path?: string; business?: string }): RenderedEmail {
  const severity = SEVERITY[alert.severity ?? "INFO"];
  const url = alert.path ? appUrl(alert.path) : undefined;
  return {
    subject: alert.title,
    text: url ? `${alert.body}\n\nOpen Occupi: ${url}` : alert.body,
    html: renderEmail({
      brand: occupi(),
      icon: "!",
      iconColor: severity.color,
      headline: alert.title,
      subhead: alert.business ? `${severity.label} · ${alert.business}` : severity.label,
      body: paragraph(alert.body),
      button: url ? { label: "Open in Occupi", url } : undefined,
      footer: ["Occupi", "You get this because you own this business on Occupi."],
    }),
  };
}

/** A note to the Occupi team from a form: a walkthrough or a payment request. */
export function teamEmail(note: { title: string; body: string }): RenderedEmail {
  return {
    subject: note.title,
    text: note.body,
    html: renderEmail({
      brand: occupi(),
      icon: "&#9993;",
      headline: note.title,
      subhead: "Note for the Occupi team",
      body: paragraph(note.body),
      footer: ["Occupi"],
    }),
  };
}
