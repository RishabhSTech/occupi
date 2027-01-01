import type { EmailExtras, EmailSender } from "@/lib/email/send";

/** Test helper: an EmailSender that records what it was asked to send. `extras[i]` belongs to `sent[i]`. */
export function capturingSender(): EmailSender & { sent: { to: string; subject: string; text: string }[]; extras: EmailExtras[]; lastCode(): string } {
  const sent: { to: string; subject: string; text: string }[] = [];
  const extras: EmailExtras[] = [];
  return {
    sent,
    extras,
    async send(to, subject, text, extra = {}) {
      sent.push({ to, subject, text });
      extras.push(extra);
    },
    lastCode() {
      const match = sent.at(-1)?.text.match(/\b(\d{6})\b/);
      if (!match) throw new Error("no code in last email");
      return match[1];
    },
  };
}
