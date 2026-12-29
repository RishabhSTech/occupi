import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { listFeeds, OTA_LABELS } from "@/lib/ical/feeds";
import { getMailboxStatus } from "@/lib/mailbox/connection";
import { listNeedsReview } from "@/lib/mailbox/review";

import { can } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { CalendarLinkForms, FeedActions, MailboxForm } from "./connect-forms";

const day = (d: Date) => d.toISOString().slice(0, 10);

// Status for everyone who may see it; the connect forms only for owners and managers (the APIs enforce this too).
export default async function IntegrationsPage() {
  const membership = await requireMembership();
  const actor = { userId: membership.userId, organizationId: membership.organizationId, role: membership.role };
  const [mailbox, feeds, review] = await Promise.all([getMailboxStatus(actor), listFeeds(actor), listNeedsReview(actor, 20)]);
  const canWrite = can(membership.role, "property:write");
  const units = canWrite
    ? (await withTenant(actor, (tx) => tx.unit.findMany({ where: { property: { isSample: false, status: { not: "ARCHIVED" } } }, select: { id: true, name: true, property: { select: { name: true } } } })))
        .map((u) => ({ id: u.id, label: `${u.property.name}: ${u.name}` }))
    : [];
  const muted = "mt-2 text-sm text-muted-foreground";
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="Inbox and calendars" description="Where your bookings come from, and how dates are kept in sync." />
      <Card>
        <CardTitle>Booking email</CardTitle>
        {!mailbox || !mailbox.connected ? (
          <p className={muted}>No mailbox connected. Bookings from Airbnb, Booking.com and Agoda are not being imported.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            <li>{mailbox.email} on {mailbox.host} <Badge tone={mailbox.status === "CONNECTED" ? "success" : "warning"}>{mailbox.status.toLowerCase()}</Badge></li>
            <li>Last checked: {mailbox.lastSyncAt ? mailbox.lastSyncAt.toISOString() : "not yet"}</li>
            <li>Emails read this month: {mailbox.emailsThisMonth} of {mailbox.limit}</li>
            {mailbox.lastError ? <li role="alert" className="text-destructive">Problem: {mailbox.lastError}</li> : null}
          </ul>
        )}
        {canWrite && <MailboxForm connected={!!mailbox?.connected} />}
      </Card>
      <Card>
        <CardTitle>Calendar feeds</CardTitle>
        {feeds.length === 0 ? (
          <p className={muted}>No calendar feeds yet. Without them, dates blocked on other sites do not block here.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border text-sm">
            {feeds.map((f) => (
              <li key={f.id} className="py-2">
                <p className="font-medium">{f.unitName}: {OTA_LABELS[f.source]} <Badge tone={f.status === "OK" ? "success" : "warning"}>{f.status.toLowerCase()}</Badge></p>
                <p className="text-muted-foreground">{f.host} · {f.lastSyncedAt ? `synced ${f.lastSyncedAt.toISOString()}` : "not synced yet"}</p>
                {f.lastError && <p className="text-destructive">Problem: {f.lastError}</p>}
                {f.conflictCount > 0 && <p className="text-amber-800">{f.conflictCount} date(s) clash with a booking here</p>}
                {canWrite && <FeedActions id={f.id} />}
              </li>
            ))}
          </ul>
        )}
        {canWrite && <CalendarLinkForms units={units} />}
      </Card>
      <Card>
        <CardTitle>Emails that need a look</CardTitle>
        {review.length === 0 ? <p className={muted}>Nothing waiting.</p> : (
          <ul className="mt-2 divide-y divide-border text-sm">
            {review.map((e) => <li key={e.id} className="py-2">{day(e.receivedAt)} · {e.subject || "(no subject)"} · {e.error ?? e.status}</li>)}
          </ul>
        )}
      </Card>
    </div>
  );
}
