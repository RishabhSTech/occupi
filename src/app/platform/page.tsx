import { notFound } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { requireSession } from "@/lib/auth/guards";
import { siteUrlFor } from "@/lib/growth/share";
import { platformAdminEmailFor } from "@/lib/platform/auth";
import { listOrganizations } from "@/lib/platform/organizations";
import { myOrganizations } from "@/lib/tenancy/my-organizations";
import { OrgActions } from "./org-actions";

export default async function PlatformPage() {
  const session = await requireSession();
  const email = await platformAdminEmailFor(session.userId);
  if (!email) notFound();
  const [orgs, mine] = await Promise.all([listOrganizations(email), myOrganizations(session.userId)]);
  return (
    <div className="oc-theme min-h-screen !bg-muted">
      <div className="mx-auto max-w-5xl p-4 sm:p-8">
        <PageHeader title="Platform admin" description={`Signed in as ${email}. Every change here is audit-logged.`} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {mine.map((o) => <a key={o.slug} className="btn btn-secondary btn-sm" href={`${siteUrlFor(o.slug)}/admin`}>Open {o.name}</a>)}
          <a className="btn btn-secondary btn-sm" href="/start?new=1">Add a business</a>
          <SignOutButton className="btn btn-secondary btn-sm" />
        </div>
        {orgs.length === 0 && <p className="text-muted-foreground">No businesses yet.</p>}
        <ul className="mt-4 flex flex-col gap-3">
          {orgs.map((o) => (
            <li key={o.id} className="panel p-5">
              <p className="font-heading text-xl font-semibold">{o.name} <span className="font-normal text-muted-foreground">({o.slug})</span></p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <Badge tone={o.status === "ACTIVE" ? "success" : "danger"}>{o.status.toLowerCase()}</Badge>
                <Badge tone={o.plan === "PRO" ? "info" : "neutral"}>{o.plan}</Badge>
                {o.founding && <Badge tone="warning">founding</Badge>}
                <span className="text-muted-foreground">{o.properties} properties · {o.live} live of {o.paidProperties} paid · {o.members} members · {o.emailsThisMonth} emails this month</span>
              </p>
              {o.referredBy && <p className="mt-1 text-sm text-muted-foreground">Referred by {o.referredBy}{o.referralCredited ? " (month granted)" : ""}</p>}
              <OrgActions id={o.id} status={o.status} plan={o.plan} founding={o.founding} properties={o.live || 1} canGrantReferral={!!o.referredBy && !o.referralCredited} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
