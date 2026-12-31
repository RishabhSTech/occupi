import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PropertyView } from "@/components/property/listing/property-view";
import { getSiteBase, getSiteOrg } from "@/lib/site/context";
import { getPublicProperty } from "@/lib/site/public";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { organizationId, branding } = await getSiteOrg();
  const property = await getPublicProperty(organizationId, (await params).slug);
  if (!property) return {};
  return { title: `${property.name} · ${branding.name}`, description: property.tagline || undefined };
}

export default async function PropertyPage({ params }: Props) {
  const { organizationId } = await getSiteOrg();
  const property = await getPublicProperty(organizationId, (await params).slug);
  if (!property) notFound();
  const base = await getSiteBase();
  return <PropertyView property={property} apiBase={base} homeHref={base || "/"} />;
}
