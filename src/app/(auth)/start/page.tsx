import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireSession } from "@/lib/auth/guards";
import { readSession, SESSION_COOKIE } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { siteUrlFor } from "@/lib/growth/share";
import { isPlatformAdmin } from "@/lib/platform/guard";
import { myOrganizations } from "@/lib/tenancy/my-organizations";
import { cookies } from "next/headers";
import { StartWizard } from "./wizard";

/** Where a signed-in person lands: their platform screen, their business, a choice of businesses, or setting one up. */
export default async function StartPage({ searchParams }: { searchParams: Promise<{ ref?: string; new?: string }> }) {
  const { ref, new: another } = await searchParams;
  const referralCode = typeof ref === "string" && /^[A-Za-z0-9]{6,12}$/.test(ref) ? ref : undefined;
  if (referralCode && !(await readSession((await cookies()).get(SESSION_COOKIE)?.value))) redirect(`/signin?ref=${referralCode}`);
  const session = await requireSession();
  const user = await db.user.findUnique({ where: { id: session.userId }, select: { email: true } });
  if (!user?.email) {
    return (
      <div className="flex flex-col items-start gap-4">
        <h1 className="text-3xl">Sign in again</h1>
        <p className="text-muted-foreground">This account no longer exists.</p>
        <SignOutButton className="btn btn-primary" />
      </div>
    );
  }

  const organizations = await myOrganizations(session.userId);
  const wantsNew = another === "1";
  if (!wantsNew && !referralCode && isPlatformAdmin(user.email)) redirect("/platform");
  if (!wantsNew && organizations.length === 1) redirect(`${siteUrlFor(organizations[0].slug)}/admin`);

  const signedInAs = (
    <p className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
      <span className="min-w-0 break-all">Signed in as {user.email}</span>
      <SignOutButton className="link min-h-11" label="Use another email" />
    </p>
  );

  if (!wantsNew && organizations.length > 1) {
    return (
      <div>
        <h1 className="text-3xl">Choose a business</h1>
        <ul className="mt-5 flex flex-col gap-2">
          {organizations.map((o) => (
            <li key={o.slug}>
              <a href={`${siteUrlFor(o.slug)}/admin`} className="btn btn-secondary btn-lg w-full">{o.name}</a>
            </li>
          ))}
        </ul>
        <Link href="/start?new=1" className="link mt-4 inline-block">Add another business</Link>
        {signedInAs}
      </div>
    );
  }

  return (
    <div>
      <StartWizard referralCode={referralCode} />
      {signedInAs}
    </div>
  );
}
