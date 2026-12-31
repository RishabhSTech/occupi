import DesignPreview from "./preview";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  return <DesignPreview view={(await searchParams).view === "listing" ? "listing" : "guest"} />;
}
