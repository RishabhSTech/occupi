import { Plus } from "lucide-react";
import { notFound } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { requireSession } from "@/lib/auth/guards";
import { platformAdminEmailFor } from "@/lib/platform/auth";
import { listOrganizations } from "@/lib/platform/organizations";
import { myOrganizations } from "@/lib/tenancy/my-organizations";
import { OrgActions } from "./org-actions";

const COLUMNS = "md:grid-cols-[minmax(0,2fr)_6rem_10rem_minmax(0,1fr)_6rem_6rem_5rem]";

export default async function PlatformPage() {
  const session = await requireSession();
  const email = await platformAdminEmailFor(session.userId);
  if (!email) notFound();
  const [orgs, mine] = await Promise.all([listOrganizations(email), myOrganizations(session.userId)]);
  return (
    <div className="oc-theme oc-app min-h-screen">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4 sm:p-6">
        <PageHeader
          title="Platform admin"
          description={`Signed in as ${email}. Every change here is audit-logged.`}
          actions={
            <>
              {mine.map((o) => <a key={o.slug} className="btn btn-secondary" href={`/s/${o.slug}/admin`}>Open {o.name}</a>)}
              <a className="btn btn-primary" href="/start?new=1"><Plus className="size-4" aria-hidden /> Add a business</a>
              <SignOutButton className="btn btn-secondary" />
            </>
          }
        />
        <div className="panel grid grid-cols-2 gap-px overflow-hidden !bg-border lg:grid-cols-4">
          <Stat label="Businesses" value={orgs.length} />
          <Stat label="On a paid plan" value={orgs.filter((o) => o.plan === "PRO").length} />
          <Stat label="Live properties" value={orgs.reduce((n, o) => n + o.live, 0)} />
          <Stat label="Suspended" value={orgs.filter((o) => o.status !== "ACTIVE").length} />
        </div>
        {orgs.length === 0 ? (
          <EmptyState message="No businesses yet." />
        ) : (
          <div className="panel overflow-hidden">
            <div aria-hidden className={`hidden gap-3 border-b border-border bg-muted px-4 py-2 text-xs font-semibold text-muted-foreground md:grid ${COLUMNS}`}>
              <span>Business</span><span>Status</span><span>Plan</span><span>Live of paid</span><span>Members</span><span>Emails</span><span />
            </div>
            <ul className="divide-y divide-border">
              {orgs.map((o) => (
                <li key={o.id}>
                  <details className="group">
                    <summary className={`grid min-h-12 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 hover:bg-muted [&::-webkit-details-marker]:hidden ${COLUMNS}`}>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{o.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{o.slug}{o.referredBy ? `, referred by ${o.referredBy}${o.referralCredited ? " (month granted)" : ""}` : ""}</span>
                      </span>
                      <span><Badge tone={o.status === "ACTIVE" ? "success" : "danger"}>{o.status.toLowerCase()}</Badge></span>
                      <span className="flex flex-wrap gap-1"><Badge tone={o.plan === "PRO" ? "info" : "neutral"}>{o.plan}</Badge>{o.founding && <Badge tone="warning">founding</Badge>}</span>
                      <span className="tabular-nums"><span className="md:hidden">Live </span>{o.live} of {o.paidProperties}<span className="text-muted-foreground"> ({o.properties} added)</span></span>
                      <span className="tabular-nums"><span className="md:hidden">Members </span>{o.members}</span>
                      <span className="tabular-nums"><span className="md:hidden">Emails </span>{o.emailsThisMonth}</span>
                      <span className="text-[0.8125rem] font-medium text-primary group-open:hidden">Manage</span>
                      <span className="hidden text-[0.8125rem] font-medium text-primary group-open:inline">Close</span>
                    </summary>
                    <div className="border-t border-border bg-muted px-4 pb-4">
                      <OrgActions id={o.id} status={o.status} plan={o.plan} founding={o.founding} properties={o.live || 1} canGrantReferral={!!o.referredBy && !o.referralCredited} />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
