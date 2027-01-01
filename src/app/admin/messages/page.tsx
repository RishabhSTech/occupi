import Link from "next/link";
import { HandledButton } from "@/app/admin/site/handled-button";
import { EmailTemplates } from "@/bo/components/admin/email-templates";
import { LogOtaMessageDialog } from "@/bo/components/admin/log-ota-message-dialog";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { EmptyState } from "@/bo/components/site/empty-state";
import { Badge } from "@/bo/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/bo/components/ui/tabs";
import { SOURCE_LABELS } from "@/bo/lib/admin/sources";
import { ProOnly } from "@/components/billing/pro-only";
import { limitsOf } from "@/lib/billing/tier";
import { requirePortfolioAccess } from "@/bo/lib/auth/guards";
import { OFFICE_ROLES } from "@/bo/lib/auth/roles";
import { db } from "@/bo/lib/db";
import { templatePreviews } from "@/bo/lib/notifications/guest-email";
import { formatDateLong, formatDateRange } from "@/bo/lib/format";
import { testLabelsHidden } from "@/lib/onboarding/demo-labels";
import { shownEmail } from "@/lib/onboarding/demo-email";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const { user } = await requirePortfolioAccess(OFFICE_ROLES);
  const { bookingInbox } = await limitsOf(user.organizationId);
  const quiet = await testLabelsHidden();
  const [requests, emails, messages, previews] = await Promise.all([
    db.enquiry.findMany({ include: { property: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 80 }),
    db.processedEmail.findMany({ include: { reservation: { select: { id: true, code: true } } }, orderBy: { receivedAt: "desc" }, take: 80 }),
    db.message.findMany({
      include: { guest: { select: { name: true } }, reservation: { select: { code: true, guest: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 80,
    }),
    templatePreviews(),
  ]);

  return (
    <AdminPage>
      <PageHeader title="Messages" description="Website requests, booking emails, what you have sent and your guest emails." actions={<LogOtaMessageDialog />} />

      <Tabs defaultValue="requests" className="mt-6">
        <TabsList>
          <TabsTrigger value="requests">Requests</TabsTrigger>
          <TabsTrigger value="emails">Booking emails</TabsTrigger>
          <TabsTrigger value="logged">Sent and logged</TabsTrigger>
          <TabsTrigger value="templates">Email templates</TabsTrigger>
        </TabsList>

        <TabsContent value="requests" className="mt-4">
          {requests.length === 0 ? (
            <EmptyState title="No requests yet" description="When a guest asks to book on your website, it shows here." />
          ) : (
            <ul className="space-y-2">
              {requests.map((r) => (
                <li key={r.id} className="soft-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{r.guestName}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.property.name} · {formatDateRange(r.checkIn, r.checkOut)} · {r.guests} {r.guests === 1 ? "guest" : "guests"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        <a href={`tel:${r.guestPhone}`} className="underline">{r.guestPhone}</a>
                        {shownEmail(r.guestEmail, quiet) && ` · ${r.guestEmail}`}
                      </p>
                    </div>
                    <Badge className={r.status === "NEW" ? "border-chart-4/25 bg-chart-4/10 text-chart-4" : "border-border bg-muted text-muted-foreground"}>
                      {r.status === "NEW" ? "New" : "Answered"}
                    </Badge>
                  </div>
                  {r.message && <p className="mt-2 text-sm whitespace-pre-line text-foreground">{r.message}</p>}
                  {r.status === "NEW" && (
                    <div className="oc-theme oc-app mt-4 flex !min-h-0 flex-wrap gap-2 !bg-transparent">
                      <Link className="btn btn-primary btn-sm" href={`/admin/reservations/new?enquiry=${r.id}`}>Add a booking</Link>
                      <HandledButton id={r.id} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="emails" className="mt-4">
          {!bookingInbox && (
            <div className="mb-4">
              <ProOnly title="Booking emails">Pro reads the confirmation emails from Airbnb, Booking.com and Agoda and puts those bookings on your calendar.</ProOnly>
            </div>
          )}
          {emails.length === 0 ? (
            bookingInbox && <EmptyState title="No booking emails yet" description="Connect your inbox on Booking sites and emails from Airbnb and others show here." />
          ) : (
            <ul className="space-y-2">
              {emails.map((e) => (
                <li key={e.id} className="soft-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <p className="min-w-0 text-sm font-medium text-foreground">{e.subject}</p>
                    <Badge className={e.status === "PROCESSED" ? "border-chart-1/25 bg-chart-1/10 text-chart-1" : "border-chart-4/25 bg-chart-4/10 text-chart-4"}>
                      {e.status === "PROCESSED" ? "Read" : e.status === "NEEDS_REVIEW" ? "Needs checking" : "Failed"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {e.source ? `${SOURCE_LABELS[e.source]} · ` : ""}{formatDateLong(e.receivedAt)}
                  </p>
                  {e.summary && <p className="mt-1 text-xs whitespace-pre-line text-muted-foreground">{e.summary}</p>}
                  {e.reservation && (
                    <Link href={`/admin/reservations?id=${e.reservation.id}`} className="mt-2 inline-block text-xs font-medium text-primary hover:underline">
                      Open booking {e.reservation.code}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="logged" className="mt-4">
          {messages.length === 0 ? (
            <EmptyState title="Nothing logged yet" description="Paste in a message from Airbnb or Booking.com so your team can see it." />
          ) : (
            <ul className="space-y-2">
              {messages.map((m) => (
                <li key={m.id} className="soft-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <p className="text-sm font-medium text-foreground">{m.reservation?.guest.name ?? m.guest?.name ?? "Guest"}</p>
                    <Badge className={m.status === "FAILED" ? "border-destructive/25 bg-destructive/10 text-destructive" : "border-border bg-muted text-muted-foreground"}>
                      {m.source ? SOURCE_LABELS[m.source] : m.channel.toLowerCase()}{m.status === "FAILED" && " · not sent"}
                    </Badge>
                  </div>
                  {m.subject && <p className="mt-2 text-sm font-medium text-foreground">{m.subject}</p>}
                  <p className="mt-1 text-xs whitespace-pre-line text-muted-foreground">{m.body}</p>
                  <p className="mt-2 text-xs text-muted-foreground/70">{formatDateLong(m.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="templates" className="mt-4 space-y-4">
          <p className="max-w-2xl text-sm text-muted-foreground">
            These carry your business name, colour and contact details, shown here with a made-up stay. The confirmation goes by itself
            when you confirm a booking. To send any of the others, open a booking, then Messages.
          </p>
          {!previews.hasReplyAddress && (
            <p className="max-w-2xl rounded-lg bg-muted/60 px-4 py-2 text-sm text-foreground">
              <Link href="/admin/site" className="font-medium underline">Add a contact email</Link> before you send, so replies reach you.
            </p>
          )}
          <EmailTemplates templates={previews.templates} />
        </TabsContent>
      </Tabs>
    </AdminPage>
  );
}
