import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSession, SESSION_COOKIE } from "@/lib/auth/session";
import { StartWizard } from "./wizard";

export default async function StartPage({ searchParams }: { searchParams: Promise<{ ref?: string; name?: string }> }) {
  const { ref, name } = await searchParams;
  const referralCode = typeof ref === "string" && /^[A-Za-z0-9]{6,12}$/.test(ref) ? ref : undefined;
  const initialName = typeof name === "string" ? name.slice(0, 60) : "";
  if (!(await readSession((await cookies()).get(SESSION_COOKIE)?.value))) {
    // Keep what they typed (and who invited them) through sign-in.
    const keep = new URLSearchParams({ ...(initialName && { name: initialName }), ...(referralCode && { ref: referralCode }) });
    redirect(keep.size ? `/signin?${keep}` : "/signin");
  }
  return <StartWizard referralCode={referralCode} initialName={initialName} />;
}
