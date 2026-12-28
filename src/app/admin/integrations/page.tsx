import Link from "next/link";
import { requireMembership } from "@/lib/auth/guards";
import { listFeeds, OTA_LABELS } from "@/lib/ical/feeds";
import { getMailboxStatus } from "@/lib/mailbox/connection";
import { listNeedsReview } from "@/lib/mailbox/review";

// Plain status page. The designed version (and the forms) arrive with the UI plan; until then the
// /api/integrations/* routes do the work and this page shows what is connected and what needs a look.
export default async function IntegrationsPage() {
  const membership = await requireMembership();
  const actor = { userId: membership.userId, organizationId: membership.organizationId, role: membership.role };
  const [mailbox, feeds, review] = await Promise.all([getMailboxStatus(actor), listFeeds(actor), listNeedsReview(actor, 20)]);

  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/admin" className="underline">
        Back
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Integrations</h1>

      <section className="mt-6">
        <h2 className="text-lg font-medium">Booking email</h2>
        {!mailbox || !mailbox.connected ? (
          <p>No mailbox connected. Bookings from Airbnb, Booking.com and Agoda are not being imported.</p>
        ) : (
          <ul className="list-disc pl-5">
            <li>
              {mailbox.email} on {mailbox.host}: {mailbox.status.toLowerCase()}
            </li>
            <li>Last checked: {mailbox.lastSyncAt ? mailbox.lastSyncAt.toISOString() : "not yet"}</li>
            <li>
              Emails read this month: {mailbox.emailsThisMonth} of {mailbox.limit}
            </li>
            {mailbox.lastError ? <li role="alert">Problem: {mailbox.lastError}</li> : null}
          </ul>
        )}
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-medium">Calendar feeds</h2>
        {feeds.length === 0 ? (
          <p>No calendar feeds yet. Without them, dates blocked on other sites do not block here.</p>
        ) : (
          <ul className="list-disc pl-5">
            {feeds.map((f) => (
              <li key={f.id}>
                {f.unitName}: {OTA_LABELS[f.source]} ({f.host}), {f.status.toLowerCase()}
                {f.lastSyncedAt ? `, synced ${f.lastSyncedAt.toISOString()}` : ", not synced yet"}
                {f.lastError ? `, problem: ${f.lastError}` : ""}
                {f.conflictCount > 0 ? `, ${f.conflictCount} date(s) clash with a booking here` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-medium">Emails that need a look</h2>
        {review.length === 0 ? (
          <p>Nothing waiting.</p>
        ) : (
          <ul className="list-disc pl-5">
            {review.map((e) => (
              <li key={e.id}>
                {e.receivedAt.toISOString().slice(0, 10)} · {e.subject || "(no subject)"} · {e.error ?? e.status}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
