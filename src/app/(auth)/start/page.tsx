import { StartWizard } from "./wizard";

export default async function StartPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  return <StartWizard referralCode={typeof ref === "string" && /^[A-Za-z0-9]{6,12}$/.test(ref) ? ref : undefined} />;
}
