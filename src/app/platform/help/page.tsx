import { HelpView } from "@/components/platform/help-view";
import { myOrganizations } from "@/lib/tenancy/my-organizations";
import { loadPanel } from "../load";

export default async function PlatformHelpPage() {
  const { userId, data } = await loadPanel();
  const mine = await myOrganizations(userId);
  return <HelpView sample={data.sample} mine={mine.map(({ slug, name }) => ({ slug, name }))} />;
}
