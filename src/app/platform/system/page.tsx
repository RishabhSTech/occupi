import { SystemView } from "@/components/platform/system-view";
import { loadPanel } from "../load";

export default async function SystemPage() {
  const { data } = await loadPanel();
  return <SystemView data={data} />;
}
