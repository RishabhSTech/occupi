/** PREVIEW BRANCH ONLY, never merge: the super admin screens on made-up data, with no sign-in and no database. */
import { ActivityView } from "@/components/platform/activity-view";
import { BusinessView } from "@/components/platform/business-view";
import { BusinessesView } from "@/components/platform/businesses-view";
import { HomeView } from "@/components/platform/home-view";
import { MoneyView } from "@/components/platform/money-view";
import { PlatformShell } from "@/components/platform/shell";
import { SystemView } from "@/components/platform/system-view";
import { needsYou } from "@/lib/platform/insights";
import { sampleSnapshot } from "@/lib/platform/sample";

export const dynamic = "force-dynamic";

export default async function DesignPreview({ searchParams }: { searchParams: Promise<{ screen?: string; walk?: string }> }) {
  const { screen = "home", walk } = await searchParams;
  const data = sampleSnapshot();
  const business = data.businesses.find((b) => b.name === "Hillside Rooms")!;
  const at = screen === "home" ? "/platform" : screen === "business" ? "/platform/businesses" : `/platform/${screen}`;
  return (
    <PlatformShell email="you@example.com" sample mine={[]} needCount={needsYou(data).length} at={at} tourKey={walk ? `preview.${walk}` : undefined}>
      {screen === "businesses" ? <BusinessesView data={data} /> : screen === "business" ? <BusinessView data={data} business={business} /> : screen === "money" ? <MoneyView data={data} /> : screen === "activity" ? <ActivityView data={data} /> : screen === "system" ? <SystemView data={data} /> : <HomeView data={data} />}
    </PlatformShell>
  );
}
