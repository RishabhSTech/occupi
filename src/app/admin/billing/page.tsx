import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { getBillingSummary } from "@/lib/billing/summary";
import { UpgradeRequestForm } from "./upgrade-request-form";

const rupees = (paise: number) => `Rs ${(paise / 100).toLocaleString("en-IN")}`;

export default async function BillingPage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  if (!can(m.role, "property:write")) return <main className="mx-auto max-w-2xl p-6"><p>Only owners and managers can see billing.</p></main>;
  const s = await getBillingSummary(actor);
  const row = (label: string, used: number, limit: number) => (
    <li key={label}>{label}: {used} of {limit}</li>
  );
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-semibold">Plan and billing</h1>
      <p className="mt-2">
        You are on <strong>{s.plan === "PRO" ? "Pro" : "Free"}</strong>
        {s.founding && " (Founding host)"}
        {s.plan === "PRO" && s.periodEnd && <> · paid until {s.periodEnd.toISOString().slice(0, 10)}</>}
      </p>
      <ul className="mt-3">
        {row("Properties", s.usage.properties, s.limits.properties)}
        {row("Team members", s.usage.teamMembers, s.limits.teamMembers)}
        {row("Booking emails read this month", s.usage.emailsThisMonth, s.limits.aiEmailsPerMonth)}
      </ul>
      {s.lockedProperties > 0 && (
        <p className="mt-3 rounded border p-3">
          {s.lockedProperties} of your properties are locked because they are over your plan. Their calendars and bookings keep working, but they are hidden from your public site until you upgrade.
        </p>
      )}
      {s.plan === "FREE" && can(m.role, "members:write") && (
        <>
          <h2 className="mt-6 text-lg font-medium">Upgrade to Pro</h2>
          <p className="mt-1">Tell us and our team will contact you, confirm your payment and switch you to Pro. There is no online checkout yet.</p>
          <UpgradeRequestForm />
        </>
      )}
      <h2 className="mt-6 text-lg font-medium">Invoices</h2>
      {s.invoices.length === 0 ? (
        <p className="mt-2">No invoices yet.</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-1">
          {s.invoices.map((i) => (
            <li key={i.id}>
              <a className="underline" href={`/api/billing/invoices/${i.id}`} target="_blank" rel="noreferrer">{i.number}</a> · {i.issuedAt.toISOString().slice(0, 10)} · {rupees(i.totalPaise)}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
