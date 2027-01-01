import { withTenant } from "@/lib/db/tenant";
import { alertEmail, type AlertSeverity } from "@/lib/email/platform";
import { getEmailSender, type EmailSender } from "@/lib/email/send";

export type AlertOptions = { severity?: AlertSeverity; /** The back-office screen that deals with it. */ path?: `/admin${string}` };

/** Emails every OWNER of the organization. Returns how many emails went out. */
export async function alertOwners(organizationId: string, subject: string, body: string, sender: EmailSender = getEmailSender(), options: AlertOptions = {}): Promise<number> {
  const owners = await withTenant({ organizationId }, (tx) =>
    tx.membership.findMany({ where: { role: "OWNER" }, include: { user: { select: { email: true } }, organization: { select: { name: true, slug: true } } } }),
  );
  let sent = 0;
  for (const o of owners) {
    if (!o.user.email) continue;
    // Through /s/<slug> so an owner of several businesses lands in the right one.
    const message = alertEmail({ title: subject, body, severity: options.severity, path: options.path && `/s/${o.organization.slug}${options.path}`, business: o.organization.name });
    try {
      await sender.send(o.user.email, message.subject, message.text, { html: message.html });
      sent++;
    } catch (error) {
      console.error("[alerts] could not email an owner", error instanceof Error ? error.message : "unknown error");
    }
  }
  return sent;
}
