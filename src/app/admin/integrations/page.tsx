import { ArrowDownToLine, ArrowUpFromLine, Mail } from "lucide-react";
import { FlowStrip } from "@/components/marketing/infographics";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { getExportUrls } from "@/lib/ical/export";
import { listFeeds, OTA_LABELS } from "@/lib/ical/feeds";
import { ProOnly } from "@/components/billing/pro-only";
import { limitsOf } from "@/lib/billing/tier";
import { getMailboxStatus } from "@/lib/mailbox/connection";
import { listNeedsReview } from "@/lib/mailbox/review";
import { anthropicKey } from "@/lib/platform/settings";
import { marketingUrl } from "@/lib/marketing/url";
import { DisconnectButton, ExportLinks, FeedActions, FeedForm, MailboxForm } from "./forms";
import { testLabelsHidden } from "@/lib/onboarding/demo-labels";

const when = (d: Date) => d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default async function IntegrationsPage() {
  const quiet = await testLabelsHidden();
  const aiKey = !!(await anthropicKey());
  const membership = await requireMembership();
  const actor = { userId: membership.userId, organizationId: membership.organizationId, role: membership.role };
  const canEdit = can(membership.role, "property:write");
  const [mailbox, feeds, review, units] = await Promise.all([
    getMailboxStatus(actor),
    listFeeds(actor),
    listNeedsReview(actor, 20),
    withTenant(actor, (tx) =>
      tx.unit.findMany({
        where: { property: { isSample: false, status: { not: "ARCHIVED" } } },
        select: { id: true, name: true, property: { select: { id: true, name: true } } },
        orderBy: [{ property: { name: "asc" } }, { name: "asc" }],
      }),
    ),
  ]);
  const choices = units.map((u) => ({ id: u.id, name: u.name === "Entire home" ? u.property.name : `${u.property.name}, ${u.name}` }));
  const links = canEdit ? (await Promise.all([...new Set(units.map((u) => u.property.id))].map((id) => getExportUrls(actor, id)))).flat() : [];
  const base = marketingUrl();
  const connected = mailbox?.connected;
  const { bookingInbox } = await limitsOf(membership.organizationId);

  return (
    <div className="columns">
      <PageHeader title="Connect Airbnb and others" description="Where your bookings come from, and how dates are closed on other sites." />

      <div className="panel span-all p-4">
        <FlowStrip
          label="How your bookings are connected"
          nodes={[
            { label: "Booking email", sub: !bookingInbox ? "On the Pro plan" : connected && mailbox.status === "CONNECTED" ? "Connected" : "Not connected", icon: Mail, tone: bookingInbox && connected && mailbox.status === "CONNECTED" ? "direct" : "sun" },
            { label: "Calendars coming in", sub: `${feeds.length} linked`, icon: ArrowDownToLine, tone: feeds.length > 0 ? "direct" : "sun" },
            { label: "Links going out", sub: `${links.length} made`, icon: ArrowUpFromLine, tone: links.length > 0 ? "direct" : "sun" },
          ]}
        />
      </div>

      {bookingInbox ? (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Booking email</CardTitle>
            {connected && !aiKey && <Badge tone="warning">reading not switched on</Badge>}
            {connected && <Badge tone={mailbox.status === "CONNECTED" ? "success" : "warning"}>{mailbox.status === "CONNECTED" ? "connected" : mailbox.status === "ERROR" ? "needs attention" : "disconnected"}</Badge>}
          </div>
          {!aiKey && (
            <p role="status" className="mt-4 rounded-xl bg-mist p-4 font-medium">Reading booking emails is not switched on for Occupi yet, so no bookings are imported from your inbox. Add them by hand or link the calendars below.</p>
          )}
          {connected ? (
            <>
              <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-3">
                <div><dt className="text-sm text-muted-foreground">Inbox</dt><dd className="font-semibold break-all">{mailbox.email}</dd></div>
                <div><dt className="text-sm text-muted-foreground">Last checked</dt><dd className="font-semibold">{mailbox.lastSyncAt ? when(mailbox.lastSyncAt) : "Not yet"}</dd></div>
                <div><dt className="text-sm text-muted-foreground">Emails read this month</dt><dd className="font-semibold tabular-nums">{mailbox.emailsThisMonth} of {mailbox.limit}</dd></div>
              </dl>
              {mailbox.lastError && <p role="alert" className="mt-4 rounded-xl bg-[#fbdcd8] p-4 font-medium text-[#8c1d16]">Problem: {mailbox.lastError}</p>}
              {canEdit && <DisconnectButton />}
            </>
          ) : (
            <>
              <p className="mt-1 text-muted-foreground">No inbox connected, so bookings from Airbnb, Booking.com and Agoda are not being imported. <a className="link" href={new URL("/help/connect-booking-email", base).toString()}>How to get an app password</a></p>
              {canEdit && <MailboxForm />}
            </>
          )}
        </Card>
      ) : (
        <Card>
          <CardTitle>Booking email</CardTitle>
          <div className="mt-3">
            <ProOnly title="Booking inbox">
              Pro reads the confirmation emails from Airbnb, Booking.com and Agoda and puts those bookings on your calendar. Your calendar links below keep working on Direct.
            </ProOnly>
          </div>
          {connected && (
            <>
              <p className="mt-3 text-sm text-muted-foreground">{mailbox.email} is saved but not being read.</p>
              {canEdit && <DisconnectButton />}
            </>
          )}
        </Card>
      )}

      <Card>
        <CardTitle>Calendars from travel sites</CardTitle>
        <p className="mt-1 text-muted-foreground">Nights booked or blocked there show up on your calendar.</p>
        {feeds.length > 0 && (
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {feeds.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-4 py-2">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">{choices.find((c) => c.id === f.unitId)?.name ?? f.unitName}: {OTA_LABELS[f.source]} <Badge tone={f.status === "OK" ? "success" : "warning"}>{f.status === "OK" ? "working" : f.status === "PAUSED" ? "paused" : "problem"}</Badge></p>
                  <p className="text-sm text-muted-foreground">{f.host}, {f.lastSyncedAt ? `read ${when(f.lastSyncedAt)}` : "not read yet"}</p>
                  {f.lastError && <p className="text-sm font-medium text-destructive">Problem: {f.lastError}</p>}
                  {f.conflictCount > 0 && <p className="text-sm font-medium text-[#8a5a00]">{f.conflictCount} date(s) clash with a booking here</p>}
                </div>
                {canEdit && <FeedActions id={f.id} />}
              </li>
            ))}
          </ul>
        )}
        {canEdit && (choices.length > 0 ? <FeedForm units={choices} /> : <p className="mt-4">{quiet ? "Add a home of your own first, then link its calendars." : "Add a home of your own first, then link its calendars. Test homes cannot be linked."}</p>)}
      </Card>

      {canEdit && choices.length > 0 && (
        <Card>
          <CardTitle>Links to paste into travel sites</CardTitle>
          <p className="mt-1 text-muted-foreground">Each link is for one home on one site. It shows only which nights are taken.</p>
          <ExportLinks units={choices} links={links.map((l) => ({ unitId: l.unitId, source: l.source, url: new URL(l.path, base).toString() }))} />
        </Card>
      )}

      {(bookingInbox || review.length > 0) && (
        <Card>
          <CardTitle>Emails that need a look</CardTitle>
          {review.length === 0 ? <p className="mt-2 text-muted-foreground">Nothing waiting.</p> : (
            <ul className="mt-4 divide-y divide-border">
              {review.map((e) => (
                <li key={e.id} className="py-2">
                  <p className="font-semibold">{e.subject || "(no subject)"}</p>
                  <p className="text-sm text-[#8a5a00]">{e.error ?? e.status}</p>
                  <p className="text-sm text-muted-foreground">Received {when(e.receivedAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
