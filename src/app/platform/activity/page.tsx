import { ActivityView } from "@/components/platform/activity-view";
import { loadPanel } from "../load";

export default async function ActivityPage() {
  const { data } = await loadPanel();
  return <ActivityView data={data} />;
}
