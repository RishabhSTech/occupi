import { notFound } from "next/navigation";
import { BusinessView } from "@/components/platform/business-view";
import { loadPanel } from "../../load";

export default async function BusinessPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ data }, { id }] = await Promise.all([loadPanel(), params]);
  const business = data.businesses.find((b) => b.id === id);
  if (!business) notFound();
  return <BusinessView data={data} business={business} />;
}
