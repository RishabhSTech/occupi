import { ArrowLeft, Check, ExternalLink, Mail, Phone } from "lucide-react";
import Link from "next/link";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { Panel } from "@/bo/components/admin/panel";
import { buttonVariants } from "@/bo/components/ui/button";
import { day, describeActivity, pricePerHomePaise, rupees, rupeesExact, setupDone, setupSteps, onFreeMonth } from "@/lib/platform/insights";
import type { Business, Snapshot } from "@/lib/platform/types";
import { ConfirmAction, RecordPayment } from "./actions";
import { payTarget, PlanBadges } from "./parts";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-semibold break-words tabular-nums">{children}</dd>
    </div>
  );
}

const INBOX = { none: "Not connected", ok: "Working", error: "Failing" };

export function BusinessView({ data, business: b }: { data: Snapshot; business: Business }) {
  const invoices = data.invoices.filter((i) => i.businessId === b.id);
  const history = data.activity.filter((a) => a.businessId === b.id);
  const path = `/api/platform/organizations/${b.id}`;
  const sample = data.sample;
  const paidNow = b.plan === "PAYING" || b.plan === "GRACE" || b.plan === "FREE_ACCESS";
  const freeMonth = onFreeMonth(b);

  return (
    <AdminPage>
      <Link href="/platform/businesses" className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-primary">
        <ArrowLeft className="size-4" aria-hidden />All businesses
      </Link>
      <PageHeader
        title={b.name}
        description={`Signed up ${day(b.createdAt)}`}
        actions={
          <>
            <a href={`/s/${b.slug}`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline" })}><ExternalLink aria-hidden />Booking site</a>
            {!b.suspended && <RecordPayment targets={[payTarget(b)]} sample={sample} />}
          </>
        }
      />
      <div className="mt-4"><PlanBadges b={b} /></div>

      {b.request && (
        <p className="mt-4 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-2 text-sm font-medium">
          Asked to pay on {day(b.request.at)}{b.request.note ? `: ${b.request.note}` : "."}
        </p>
      )}

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-3">
        <Panel title="Plan">
          <dl className="divide-y divide-border">
            <Fact label={b.plan === "FREE_MONTH" ? "Free until" : b.plan === "FREE_ENDED" ? "Free month ended" : "Paid until"}>{b.paidUntil ? day(b.paidUntil) : b.plan === "FREE_ACCESS" ? "No end date" : "Never paid"}</Fact>
            <Fact label={freeMonth ? "Homes free" : "Homes paid for"}>{b.paidProperties}</Fact>
            <Fact label="Homes live">{b.live} of {b.homes} added</Fact>
            <Fact label="Plan">{b.tier === "DIRECT" ? "Direct" : "Pro"}</Fact>
            <Fact label="Price per home">{rupees(pricePerHomePaise(b))} + GST</Fact>
          </dl>
        </Panel>

        <Panel title="Owner">
          <p className="text-sm font-semibold">{b.ownerName || "No name given"}</p>
          <ul className="mt-2 space-y-2 text-sm">
            {b.ownerEmail && <li><a href={`mailto:${b.ownerEmail}`} className="flex items-center gap-2 break-all text-primary"><Mail className="size-4 shrink-0" aria-hidden />{b.ownerEmail}</a></li>}
            {b.phone && <li><a href={`tel:${b.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 text-primary"><Phone className="size-4 shrink-0" aria-hidden />{b.phone}</a></li>}
          </ul>
          <dl className="mt-4 divide-y divide-border border-t border-border">
            <Fact label="People with a sign-in">{b.members}</Fact>
            <Fact label="Referred by">{b.referredBy ? `${b.referredBy}${b.referralCredited ? " (month given)" : ""}` : "Nobody"}</Fact>
          </dl>
        </Panel>

        <Panel title="Setup" description={`${setupDone(b)} of ${setupSteps(b).length} done`}>
          <ul className="space-y-2">
            {setupSteps(b).map((s) => (
              <li key={s.id} className={`flex items-center gap-2 text-sm ${b.setup[s.id] ? "" : "text-muted-foreground"}`}>
                <span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-full ${b.setup[s.id] ? "bg-primary text-white" : "border-2 border-input"}`}>{b.setup[s.id] && <Check className="size-4" />}</span>
                {s.label}
                <span className="sr-only">{b.setup[s.id] ? " (done)" : " (not done)"}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Syncing">
          <dl className="divide-y divide-border">
            <Fact label="Booking inbox">{b.tier === "DIRECT" ? "Not in Direct" : INBOX[b.inbox]}</Fact>
            <Fact label="Calendar links">{b.calendars === 0 ? "None" : b.calendarsFailing ? `${b.calendarsFailing} of ${b.calendars} failing` : `${b.calendars} working`}</Fact>
            <Fact label="Emails read this month">{b.emailsThisMonth}</Fact>
            <Fact label="Emails the host must check">{b.emailsToCheck}</Fact>
          </dl>
        </Panel>

        <Panel title="Payments" className="lg:col-span-2" flush>
          {invoices.length === 0 ? (
            <p className="px-6 py-6 text-sm text-muted-foreground">No payment recorded yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {invoices.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-6 py-4 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{i.number}</span>
                    <span className="block text-xs break-all text-muted-foreground">{day(i.issuedAt)} · {i.reference}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{rupeesExact(i.totalPaise)}</span>
                  {!sample && <a href={`/api/platform/invoices/${i.id}`} target="_blank" rel="noreferrer" className="font-medium text-primary">Invoice</a>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
        <Panel title="History" className="lg:col-span-2" flush>
          {history.length === 0 ? (
            <p className="px-6 py-6 text-sm text-muted-foreground">Nothing has happened yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {history.map((a) => (
                <li key={a.id} className="px-6 py-4">
                  <p className="text-sm">{describeActivity(a)}</p>
                  <p className="text-xs break-all text-muted-foreground">{day(a.at)} · {a.actor}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Access" description="Each one asks before it changes anything">
          <div className="flex flex-col items-stretch gap-2">
            {b.referredBy && !b.referralCredited && (
              <ConfirmAction label="Give referral month" title={`Give ${b.referredBy} a free month?`} text={`Because they referred ${b.name}. This can be done once.`} request={{ path: `${path}/referral`, method: "POST", body: {} }} done="Free month given" sample={sample} />
            )}
            <ConfirmAction
              label={b.tier === "DIRECT" ? "Move to Pro" : "Move to Direct"}
              title={b.tier === "DIRECT" ? `Move ${b.name} to Pro?` : `Move ${b.name} to Direct?`}
              text={b.tier === "DIRECT" ? "They get the booking inbox and suggested prices straight away. Their next payment is at the Pro price." : "Their booking inbox stops being read and suggested prices are hidden. Their next payment is at the Direct price."}
              request={{ path, method: "PATCH", body: { tier: b.tier === "DIRECT" ? "PRO" : "DIRECT" } }}
              done="Saved"
              sample={sample}
            />
            <ConfirmAction
              label={b.gstAddon ? "Switch off GST add-on" : "Switch on GST add-on"}
              title={b.gstAddon ? `Switch off GST for ${b.name}?` : `Switch on GST for ${b.name}?`}
              text={b.gstAddon ? "No GST is added to new prices. Invoices already made stay." : "Switch it on once they have paid for it. They then add their GSTIN under Settings, GST."}
              request={{ path, method: "PATCH", body: { gstAddon: !b.gstAddon } }}
              done="Saved"
              sample={sample}
            />
            {!paidNow && <ConfirmAction
              label="Give free access"
              title={`Give ${b.name} free access?`}
              text="Their homes can be live with no end date and no invoice, until you end it."
              ask={{ name: "properties", label: "How many homes", type: "number", initial: String(Math.max(b.homes, 1)) }}
              request={{ path, method: "PATCH", body: { plan: "PRO" } }}
              done="Free access given"
              sample={sample}
            />}
            {(paidNow || freeMonth) && (
              <ConfirmAction label={freeMonth ? "End free month" : "End paid time"} title={freeMonth ? `End the free month for ${b.name}?` : `End paid time for ${b.name}?`} text="Their live homes are hidden from the public site straight away. Nothing is deleted." request={{ path, method: "PATCH", body: { plan: "FREE" } }} done="Paid time ended" sample={sample} variant="destructive" />
            )}
            {b.suspended ? (
              <ConfirmAction label="Reinstate" title={`Reinstate ${b.name}?`} text="Their team can sign in again and their booking site comes back." request={{ path, method: "PATCH", body: { status: "ACTIVE", reason: "reinstated" } }} done="Reinstated" sample={sample} />
            ) : (
              <ConfirmAction label="Suspend" title={`Suspend ${b.name}?`} text="Their team is locked out and their booking site goes offline. Nothing is deleted." ask={{ name: "reason", label: "Why (kept in the history)", type: "text" }} request={{ path, method: "PATCH", body: { status: "SUSPENDED" } }} done="Suspended" sample={sample} variant="destructive" />
            )}
          </div>
        </Panel>
      </div>
    </AdminPage>
  );
}
