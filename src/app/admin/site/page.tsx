import Link from "next/link";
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
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-semibold">Your booking site</h1>
      <p className="mt-2">Guests see it at <a className="underline" href={url}>{url}</a></p>

      <h2 className="mt-6 text-lg font-medium">New enquiries</h2>
      {enquiries.length === 0 ? (
        <p className="mt-2">No new enquiries.</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {enquiries.map((e) => (
            <li key={e.id} className="rounded border p-3">
              <p className="font-medium">{e.guestName} · {e.guestPhone}{e.guestEmail && ` · ${e.guestEmail}`}</p>
              <p>{e.propertyName}: {e.checkIn} to {e.checkOut}, {e.guests} guest(s)</p>
              {e.message && <p className="whitespace-pre-line">{e.message}</p>}
              <HandledButton id={e.id} />
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-6 text-lg font-medium">Listings</h2>
      <ul className="mt-2 flex flex-col gap-1">
        {properties.map((p) => (
          <li key={p.id}>
            {p.name} ({p.status.toLowerCase()}){canEdit && <> · <Link className="underline" href={`/admin/properties/${p.id}/listing`}>Edit photos and details</Link></>}
          </li>
        ))}
      </ul>

      {canEdit && (
        <>
          <h2 className="mt-6 text-lg font-medium">Branding</h2>
          <BrandingForm initial={branding} />
        </>
      )}
    </main>
  );
}
