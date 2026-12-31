import { BusinessesView } from "@/components/platform/businesses-view";
import { FILTERS } from "@/lib/platform/insights";
import { loadPanel } from "../load";

export default async function BusinessesPage({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  const [{ data }, { q, show }] = await Promise.all([loadPanel(), searchParams]);
  const query = typeof q === "string" ? q.slice(0, 100) : "";
  const filter = FILTERS.find((f) => f.id === show)?.id ?? "all";
  // Keyed so a new search from the top bar starts the list again.
  return <BusinessesView key={`${filter}|${query}|${data.sample}`} data={data} initialQuery={query} initialFilter={filter} />;
}
