import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSession, SESSION_COOKIE } from "@/lib/auth/session";
import { SignInForm } from "./signin-form";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  const referralCode = typeof ref === "string" && /^[A-Za-z0-9]{6,12}$/.test(ref) ? ref : undefined;
  // Already signed in: /start sends each person to their own place.
  if (await readSession((await cookies()).get(SESSION_COOKIE)?.value)) redirect(referralCode ? `/start?ref=${referralCode}` : "/start");
  return <SignInForm referralCode={referralCode} />;
}
