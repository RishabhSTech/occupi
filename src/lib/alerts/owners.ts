import { withTenant } from "@/lib/db/tenant";
import { getEmailSender, type EmailSender } from "@/lib/email/send";

/** Emails every OWNER of the organization. Returns how many emails went out. */
export async function alertOwners(organizationId: string, subject: string, body: string, sender: EmailSender = getEmailSender()): Promise<number> {
  const owners = await withTenant({ organizationId }, (tx) =>
    tx.membership.findMany({ where: { role: "OWNER" }, include: { user: { select: { email: true } } } }),
  );
  let sent = 0;
  for (const o of owners) {
    if (!o.user.email) continue;
    try {
      await sender.send(o.user.email, subject, body);
      sent++;
    } catch (error) {
      console.error("[alerts] could not email an owner", error instanceof Error ? error.message : "unknown error");
    }
  }
  return sent;
}
