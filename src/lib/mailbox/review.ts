import "server-only";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";

/** Emails that need a person: set aside or failed, newest first. Metadata only; bodies are never stored. */
export async function listNeedsReview(actor: Actor, limit = 100) {
  assertCan(actor, "reservation:read");
  return withTenant(actor, (tx) =>
    tx.processedEmail.findMany({
      where: { status: { in: ["NEEDS_REVIEW", "FAILED"] } },
      orderBy: { receivedAt: "desc" },
      take: Math.min(limit, 200),
      select: { id: true, receivedAt: true, fromAddress: true, subject: true, source: true, classification: true, status: true, error: true, summary: true, reservationId: true },
    }),
  );
}
