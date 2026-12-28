import "server-only";
import nodemailer from "nodemailer";

export interface EmailSender {
  send(to: string, subject: string, text: string): Promise<void>;
}

class SmtpSender implements EmailSender {
  private readonly transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  });

  async send(to: string, subject: string, text: string): Promise<void> {
    const from = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;
    await this.transport.sendMail({ from, to, subject, text });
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
