import { SignInForm } from "./sign-in-form";

/** New visitors (from "Get started" or a claimed address) begin with an emailed code; everyone else with their password. */
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ new?: string; name?: string }> }) {
  const { new: isNew, name } = await searchParams;
  return <SignInForm startWithCode={isNew !== undefined || Boolean(name)} />;
}
