import type { EmailSender } from "@/lib/email/send";

/** Test helper: an EmailSender that records what it was asked to send. */
export function capturingSender(): EmailSender & { sent: { to: string; subject: string; text: string }[]; lastCode(): string } {
  const sent: { to: string; subject: string; text: string }[] = [];
  return {
    sent,
    async send(to, subject, text) {
      sent.push({ to, subject, text });
    },
    lastCode() {
      const match = sent.at(-1)?.text.match(/\b(\d{6})\b/);
      if (!match) throw new Error("no code in last email");
      return match[1];
    },
  };
}
