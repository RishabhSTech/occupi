import Link from "next/link";
import { forbidden, notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can, NotFoundError } from "@/lib/auth/permissions";
import { listPhotos } from "@/lib/property/photos";
import { getProperty } from "@/lib/property/properties";
import { ListingEditor } from "./listing-editor";
import { ListingEditor as GuestPageEditor } from "@/bo/components/admin/listing-editor";
import { listingEditorValue } from "@/lib/listing/editor-value";
import { getStayInfo } from "@/lib/stay/info";
import { storeConfig } from "@/lib/storage/object-store";
import { StayForm } from "./stay-form";

async function load(actor: Parameters<typeof getProperty>[0], id: string) {
  try {
    return await Promise.all([getProperty(actor, id), listPhotos(actor, id)]);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
}

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const m = await requireMembership();
  if (!can(m.role, "property:write")) forbidden();
  const { id } = await params;
  const [property, photos] = await load({ userId: m.userId, organizationId: m.organizationId, role: m.role }, id);
  const stayInfo = await getStayInfo(m.organizationId, id);
  const uploads = !!(await storeConfig());
  return (
    <div className="flex flex-col gap-4">
      <p>
        <Link className="link" href="/admin/properties">All homes</Link>
      </p>
      <PageHeader title={property.name} description="Price, photos and details guests see on your booking site." />
      <ListingEditor
        propertyId={id}
        uploads={uploads}
        photos={photos.map((p) => ({ id: p.id, url: p.url, alt: p.alt }))}
        status={property.status}
        basics={{
          name: property.name, description: property.description, city: property.city, state: property.state, addressLine: property.addressLine,
          basePrice: Number(property.basePrice), cleaningFee: Number(property.cleaningFee),
          maxGuests: property.maxGuests, bedrooms: property.bedrooms, beds: property.beds, bathrooms: property.bathrooms,
        }}
        tagline={property.tagline}
      />
      <GuestPageEditor propertyId={id} propertyName={property.name} maxGuests={property.maxGuests} initial={listingEditorValue(property)} />
      <StayForm propertyId={id} initial={stayInfo} />
    </div>
  );
}
