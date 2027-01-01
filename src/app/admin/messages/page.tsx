import Link from "next/link";
import { HandledButton } from "@/app/admin/site/handled-button";
import { LogOtaMessageDialog } from "@/bo/components/admin/log-ota-message-dialog";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { EmptyState } from "@/bo/components/site/empty-state";
import { Badge } from "@/bo/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/bo/components/ui/tabs";
import { SOURCE_LABELS } from "@/bo/lib/admin/sources";
import { requirePortfolioAccess } from "@/bo/lib/auth/guards";
import { OFFICE_ROLES } from "@/bo/lib/auth/roles";
import { db } from "@/bo/lib/db";
import { formatDateLong, formatDateRange } from "@/bo/lib/format";
import { testLabelsHidden } from "@/lib/onboarding/demo-labels";
import { shownEmail } from "@/lib/onboarding/demo-email";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  await requirePortfolioAccess(OFFICE_ROLES);
  const quiet = await testLabelsHidden();
  const [requests, emails, messages] = await Promise.all([
    db.enquiry.findMany({ include: { property: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 80 }),
    db.processedEmail.findMany({ include: { reservation: { select: { id: true, code: true } } }, orderBy: { receivedAt: "desc" }, take: 80 }),
    db.message.findMany({
      include: { guest: { select: { name: true } }, reservation: { select: { code: true, guest: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 80,
    }),
  ]);

  return (
    <AdminPage>
      <PageHeader title="Messages" description="Website requests, booking emails and the messages you log." actions={<LogOtaMessageDialog />} />

      <Tabs defaultValue="requests" className="mt-6">
        <TabsList>
          <TabsTrigger value="requests">Requests</TabsTrigger>
          <TabsTrigger value="emails">Booking emails</TabsTrigger>
          <TabsTrigger value="logged">Logged</TabsTrigger>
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
          {emails.length === 0 ? (
            <EmptyState title="No booking emails yet" description="Connect your inbox on Booking sites and emails from Airbnb and others show here." />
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
                    <Badge className="border-border bg-muted text-muted-foreground">{m.source ? SOURCE_LABELS[m.source] : m.channel.toLowerCase()}</Badge>
                  </div>
                  {m.subject && <p className="mt-2 text-sm font-medium text-foreground">{m.subject}</p>}
                  <p className="mt-1 text-xs whitespace-pre-line text-muted-foreground">{m.body}</p>
                  <p className="mt-2 text-xs text-muted-foreground/70">{formatDateLong(m.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </AdminPage>
  );
}
