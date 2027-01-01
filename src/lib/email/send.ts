import "server-only";
import nodemailer from "nodemailer";

/** What goes with the plain text: the designed version, and who the email appears to come from. */
export type EmailExtras = { html?: string; fromName?: string; replyTo?: string; bcc?: string };

export interface EmailSender {
  send(to: string, subject: string, text: string, extras?: EmailExtras): Promise<void>;
}

/** SMTP_FROM_EMAIL may be `addr` or `Name <addr>`. Only the address is kept, so each email can carry its own name. */
export function senderAddress(configured: string | undefined): string {
  const value = (configured ?? "").trim();
  return /<([^<>]+)>\s*$/.exec(value)?.[1].trim() ?? value;
}

class SmtpSender implements EmailSender {
  private readonly transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    // Sign-in and guest emails are sent while someone is waiting on the screen.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 10_000,
  });

  async send(to: string, subject: string, text: string, extras: EmailExtras = {}): Promise<void> {
    const address = senderAddress(process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER);
    await this.transport.sendMail({
      from: { name: extras.fromName || "Occupi", address },
      to,
      subject,
      text,
      html: extras.html,
      replyTo: extras.replyTo,
      bcc: extras.bcc,
    });
  }
}

/** Development fallback: prints the email. Never used in production. */
class LogSender implements EmailSender {
  async send(to: string, subject: string, text: string): Promise<void> {
    console.log(`[email:dev] to=${to} subject=${subject}\n${text}`);
  }
}

let override: EmailSender | null = null;

/** Tests inject a sender here; pass null to restore the default. */
export function setEmailSender(sender: EmailSender | null): void {
  override = sender;
}

export function getEmailSender(): EmailSender {
  if (override) return override;
  if (process.env.SMTP_HOST) return new SmtpSender();
  if (process.env.NODE_ENV === "production") throw new Error("SMTP_HOST is not configured; refusing to send email");
  return new LogSender();
}
