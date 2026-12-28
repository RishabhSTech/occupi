import { forbidden, notFound } from "next/navigation";
import { requireMembership } from "@/lib/auth/guards";
import { can, NotFoundError } from "@/lib/auth/permissions";
import { listPhotos } from "@/lib/property/photos";
import { getProperty } from "@/lib/property/properties";
import { ListingEditor } from "./listing-editor";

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
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-semibold">{property.name}: listing</h1>
      <ListingEditor
        propertyId={id}
        photos={photos.map((p) => ({ id: p.id, url: p.url, alt: p.alt }))}
        details={{ tagline: property.tagline, amenities: property.amenities, houseRules: property.houseRules, cancellationPolicy: property.cancellationPolicy }}
      />
    </main>
  );
}
