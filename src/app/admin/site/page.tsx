import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { currentOrganization } from "@/lib/tenancy/current-organization";
import { formatDateShort } from "@/lib/format";
import { siteUrlFor } from "@/lib/growth/share";
import { listProperties } from "@/lib/property/properties";
import { listEnquiries } from "@/lib/site/enquiry";
import { testLabelsHidden } from "@/lib/onboarding/demo-labels";
import { getBranding } from "@/lib/tenancy/branding";
import { BrandingForm } from "./branding-form";
import { HandledButton } from "./handled-button";
import { shownEmail } from "@/lib/onboarding/demo-email";

export default async function SitePage() {
  const quiet = await testLabelsHidden();
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const org = await currentOrganization(m.userId, m.organizationId);
  const url = siteUrlFor(org.slug);
  const [branding, properties, enquiries] = await Promise.all([
    getBranding(actor),
    listProperties(actor),
    can(m.role, "reservation:write") ? listEnquiries(actor, { status: "NEW" }) : Promise.resolve([]),
  ]);
  const canEdit = can(m.role, "property:write");
  return (
    <div className="columns">
      <PageHeader title="Your booking site" description={url.replace(/^https?:\/\//, "")} actions={<a className="btn btn-secondary" href={url}>Open site <ExternalLink className="size-4" aria-hidden /></a>} />
      <section aria-labelledby="requests" className="flex flex-col gap-4">
        <h2 id="requests">New requests</h2>
        {enquiries.length === 0 ? <EmptyState message="No new requests. When a guest asks to book on your site, it appears here." action={{ href: "/admin/share", label: "Share your site" }} /> : (
          <ul className="flex flex-col gap-4">
            {enquiries.map((e) => (
              <li key={e.id} className="panel border-l-4 !border-l-marigold p-4">
                <p className="text-lg font-semibold">{e.guestName}</p>
                <p>{e.propertyName}, {formatDateShort(e.checkIn)} to {formatDateShort(e.checkOut)}, {e.guests} guest{e.guests === 1 ? "" : "s"}</p>
                <p className="text-muted-foreground">
                  <a className="link" href={`tel:${e.guestPhone}`}>{e.guestPhone}</a>
                  {shownEmail(e.guestEmail, quiet) && <>, {e.guestEmail}</>}
                </p>
                {e.message && <p className="mt-2 rounded-xl bg-mist p-4 whitespace-pre-line">{e.message}</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link className="btn btn-primary" href={`/admin/reservations/new?enquiry=${e.id}`}>Add a booking</Link>
                  <HandledButton id={e.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Card>
        <CardTitle>Homes on the site</CardTitle>
        {properties.length === 0 ? <p className="mt-2 text-muted-foreground">No homes yet. <Link className="link" href="/admin/properties">Add one</Link>.</p> : (
          <ul className="mt-4 divide-y divide-border">
            {properties.map((p) => (
              <li key={p.id} className="flex min-h-13 flex-wrap items-center justify-between gap-4 py-2">
                <span className="flex items-center gap-2 font-medium">{p.name} <Badge tone={p.status === "ACTIVE" && (!p.isSample || quiet) ? "success" : "warning"}>{p.isSample && !quiet ? "Test" : p.status === "ACTIVE" ? "Live" : p.status.toLowerCase()}</Badge></span>
                {canEdit && <Link className="link" href={`/admin/properties/${p.id}/listing`}>Edit photos and details</Link>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      {canEdit && (
        <Card>
          <CardTitle>Branding</CardTitle>
          <BrandingForm initial={branding} />
        </Card>
      )}
    </div>
  );
}
