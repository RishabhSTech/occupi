import "server-only";
import { ensureCategories, postLedger } from "@/bo/lib/finance/ledger";
import { db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";
import { getEmailSender, type EmailSender } from "@/lib/email/send";
import { shiftMonth, todayIn } from "@/lib/statement/build";
import { statementEmail } from "@/lib/statement/email";
import { loadStatement } from "@/lib/statement/load";
import { listStatementDue } from "./due";

/** The first month that is emailed, so that going live sends nothing about months already past. */
export const FIRST_EMAILED_MONTH = "2027-01";

/** The month to email now: last month, during the first week of this one. A week, so a missed day is made up. */
export function monthToEmail(now: Date): string | null {
  const today = todayIn("Asia/Kolkata", now);
  if (Number(today.slice(8)) > 7) return null;
  const month = shiftMonth(today.slice(0, 7), -1);
  return month >= FIRST_EMAILED_MONTH ? month : null;
}

export type StatementResult = { sent: number; errors: number };

/** Emails each business's owners their last month. Each business is claimed first, so it gets one email. */
export async function sendMonthlyStatements(options: { now?: Date; sender?: EmailSender; limit?: number } = {}): Promise<StatementResult> {
  const now = options.now ?? new Date();
  const result: StatementResult = { sent: 0, errors: 0 };
  const month = monthToEmail(now);
  if (!month) return result;

  for (const organizationId of await listStatementDue(month, options.limit ?? 50)) {
    let before: string | null = null;
    try {
      const claimed = await withTenant({ organizationId }, async (tx) => {
        const org = await tx.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { slug: true, statementSentMonth: true } });
        const { count } = await tx.organization.updateMany({
          where: { id: organizationId, statementEmail: true, statementSentMonth: org.statementSentMonth },
          data: { statementSentMonth: month },
        });
        return count ? org : null;
      });
      if (!claimed) continue;
      before = claimed.statementSentMonth;

      const { statement, owners } = await withTenant(
        { organizationId },
        async (tx) => {
          await ensureCategories(tx);
          await postLedger(tx, organizationId);
          return {
            // Made-up homes from the test data are never emailed about.
            statement: await loadStatement(tx, { organizationId, month, includeSample: false, now }),
            owners: await tx.membership.findMany({ where: { role: "OWNER" }, select: { user: { select: { email: true } } } }),
          };
        },
        db,
        { timeout: 20_000 },
      );
      if (!statement || (!statement.lines.length && !statement.nights)) continue;

      const message = statementEmail(statement, claimed.slug);
      const sender = options.sender ?? getEmailSender();
      let sent = 0;
      let failed = 0;
      for (const { user } of owners) {
        if (!user.email) continue;
        try {
          await sender.send(user.email, message.subject, message.text, { html: message.html });
          sent++;
        } catch (error) {
          failed++;
          console.error("[statements] could not email an owner", error instanceof Error ? error.message : "unknown error");
        }
      }
      result.sent += sent;
      if (failed && !sent) throw new Error("no owner could be emailed");
    } catch (error) {
      result.errors++;
      console.error("[statements] failed", error instanceof Error ? error.message : "unknown error");
      // Give the claim back so tomorrow's run tries again.
      if (before !== null) {
        const previous: string = before;
        await withTenant({ organizationId }, (tx) => tx.organization.update({ where: { id: organizationId }, data: { statementSentMonth: previous } })).catch(() => {});
      }
    }
  }
  return result;
}
