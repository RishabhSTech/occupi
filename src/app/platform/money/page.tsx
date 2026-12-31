import { MoneyView } from "@/components/platform/money-view";
import { loadPanel } from "../load";

export default async function MoneyPage() {
  const { data } = await loadPanel();
  return <MoneyView data={data} />;
}
