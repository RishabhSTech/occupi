import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { listProperties } from "@/lib/property/properties";
import { listEnquiries } from "@/lib/site/enquiry";
import { getBranding } from "@/lib/tenancy/branding";
import { BrandingForm } from "./branding-form";
import { HandledButton } from "./handled-button";

export default async function SitePage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const org = await withTenant(actor, (tx) => tx.organization.findUniqueOrThrow({ where: { id: m.organizationId }, select: { slug: true } }));
  const root = process.env.APP_ROOT_DOMAIN ?? "";
  const url = `${root.includes("localhost") ? "http" : "https"}://${org.slug}.${root}`;
  const [branding, properties, enquiries] = await Promise.all([
    getBranding(actor),
    listProperties(actor),
    can(m.role, "reservation:write") ? listEnquiries(actor, { status: "NEW" }) : Promise.resolve([]),
  ]);
  const canEdit = can(m.role, "property:write");
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="Your booking site" description="Guests see it at this address." actions={<a className="inline-flex h-11 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium" href={url}>Open site</a>} />
      <Card>
        <CardTitle>New enquiries</CardTitle>
        <div className="mt-3">
          {enquiries.length === 0 ? <EmptyState message="No new enquiries." /> : (
            <ul className="flex flex-col gap-2">
              {enquiries.map((e) => (
                <li key={e.id} className="rounded-lg border border-border p-3">
                  <p className="font-medium">{e.guestName} · {e.guestPhone}{e.guestEmail && ` · ${e.guestEmail}`}</p>
                  <p className="text-sm">{e.propertyName}: {e.checkIn} to {e.checkOut}, {e.guests} guest(s)</p>
                  {e.message && <p className="whitespace-pre-line text-sm text-muted-foreground">{e.message}</p>}
                  <HandledButton id={e.id} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
      <Card>
        <CardTitle>Listings</CardTitle>
        <ul className="mt-2 divide-y divide-border">
          {properties.map((p) => (
            <li key={p.id} className="flex min-h-11 items-center justify-between gap-3 text-sm">
              <span>{p.name} <Badge>{p.status.toLowerCase()}</Badge></span>
              {canEdit && <Link className="underline" href={`/admin/properties/${p.id}/listing`}>Edit photos and details</Link>}
            </li>
          ))}
        </ul>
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
