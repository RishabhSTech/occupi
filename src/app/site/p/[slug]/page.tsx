import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PropertyView } from "@/components/property/listing/property-view";
import { getSiteBase, getSiteOrg, getSitePreview } from "@/lib/site/context";
import { getPublicProperty } from "@/lib/site/public";
import { readStay, stayQuery, type SearchParams } from "@/lib/site/stay";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams?: Promise<SearchParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { organizationId, branding } = await getSiteOrg();
  const property = await getPublicProperty(organizationId, (await params).slug, { samples: await getSitePreview() });
  if (!property) return {};
  return { title: `${property.name} · ${branding.name}`, description: property.tagline || undefined };
}

export default async function PropertyPage({ params, searchParams }: Props) {
  const { organizationId } = await getSiteOrg();
  const property = await getPublicProperty(organizationId, (await params).slug, { samples: await getSitePreview() });
  if (!property) notFound();
  const base = await getSiteBase();
  const stay = readStay((await searchParams) ?? {});
  return <PropertyView property={property} apiBase={base} homeHref={`${base || "/"}${stayQuery(stay)}`} stay={stay} />;
}
