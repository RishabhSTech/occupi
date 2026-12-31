import { HomeView } from "@/components/platform/home-view";
import { loadPanel } from "./load";

export default async function PlatformPage() {
  const { data } = await loadPanel();
  return <HomeView data={data} />;
}
