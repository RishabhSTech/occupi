import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/guards";
import { platformAdminEmailFor } from "@/lib/platform/auth";
import { listOrganizations } from "@/lib/platform/organizations";
import { OrgActions } from "./org-actions";

export default async function PlatformPage() {
  const session = await requireSession();
  const email = await platformAdminEmailFor(session.userId);
  if (!email) notFound();
  const orgs = await listOrganizations(email);
  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-2xl font-semibold">Platform admin</h1>
      <p className="mt-1">Signed in as {email}. Every change here is audit-logged.</p>
      <ul className="mt-4 flex flex-col gap-3">
        {orgs.map((o) => (
          <li key={o.id} className="rounded border p-3">
            <p className="font-medium">{o.name} <span className="font-normal">({o.slug})</span> · {o.status.toLowerCase()} · {o.plan}{o.founding && " · founding"}</p>
            <p>{o.properties} properties · {o.members} members · {o.emailsThisMonth} emails this month</p>
            <OrgActions id={o.id} status={o.status} plan={o.plan} founding={o.founding} />
          </li>
        ))}
      </ul>
    </main>
  );
}
