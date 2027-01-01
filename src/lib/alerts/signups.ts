/**
 * Tells the Occupi team when somebody signs up: once when their account is first created, and again when
 * they name their business, because signing in only asks for an email. Never holds sign-up back.
 */
import "server-only";
import { after } from "next/server";
import { db } from "@/lib/db/client";
import { teamEmail } from "@/lib/email/platform";
import { getEmailSender } from "@/lib/email/send";
import { appUrl } from "@/lib/email/site-url";
import { contactRecipient } from "@/lib/marketing/contact";

/** SIGNUP_ALERT_EMAILS (comma separated) when set, otherwise wherever walkthrough requests go. */
export function signupAlertRecipients(): string[] {
  const set = (process.env.SIGNUP_ALERT_EMAILS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (set.length) return set;
  const fallback = contactRecipient();
  return fallback ? [fallback] : [];
}

const oneLine = (value: string) => value.replace(/[\u0000-\u001f\u2028\u2029]+/g, " ").trim();

const indiaTime = (at: Date) =>
  `${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(at)} (India time)`;

const reason = (error: unknown) => (error instanceof Error ? error.message : "unknown error");

async function tellTeam(title: string, lines: string[]): Promise<void> {
  const recipients = signupAlertRecipients();
  if (!recipients.length) console.warn("[signup-alert] no address to send to: set SIGNUP_ALERT_EMAILS");
  const message = teamEmail({ title, body: lines.join("\n") });
  for (const to of recipients) {
    try {
      await getEmailSender().send(to, message.subject, message.text, { html: message.html });
    } catch (error) {
      console.error("[signup-alert] send failed", reason(error));
    }
  }
}

export async function alertNewAccount(email: string, at: Date = new Date()): Promise<void> {
  const who = oneLine(email).toLowerCase();
  await tellTeam(`New Occupi account: ${who}`, [`Email: ${who}`, `Signed up: ${indiaTime(at)}`]);
}

export async function alertNewBusiness(business: { userId: string; name: string; slug: string }, at: Date = new Date()): Promise<void> {
  const owner = await db.user.findUnique({ where: { id: business.userId }, select: { email: true } });
  const name = oneLine(business.name);
  await tellTeam(`New Occupi business: ${name}`, [
    `Business: ${name}`,
    `Email: ${owner?.email ?? "not known"}`,
    `Booking site: ${appUrl(`/s/${business.slug}`)}`,
    `Set up: ${indiaTime(at)}`,
  ]);
}

/** Sends after the reply has gone, so a slow or broken mail server never delays or fails sign-up. */
export function alertAfterResponse(alert: () => Promise<void>): void {
  const run = () => alert().catch((error) => console.error("[signup-alert]", reason(error)));
  try {
    after(run);
  } catch {
    // Called outside a request (tests): there is no response to wait for.
    void run();
  }
}
