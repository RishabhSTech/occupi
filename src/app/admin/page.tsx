import Link from "next/link";
import { requireMembership } from "@/lib/auth/guards";
import { withTenant } from "@/lib/db/tenant";
import { getChecklist, type ChecklistStepId } from "@/lib/onboarding/checklist";

const STEPS: Record<ChecklistStepId, { label: string; href: string }> = {
  business: { label: "Name your business", href: "/admin" },
  property: { label: "Add your first property", href: "/admin/properties" },
  photo: { label: "Add a photo", href: "/admin/properties" },
  price: { label: "Set a nightly price", href: "/admin/properties" },
  live: { label: "Make a property live", href: "/admin/properties" },
  inbox: { label: "Connect your booking inbox", href: "/admin/integrations" },
  calendar: { label: "Add a calendar feed", href: "/admin/integrations" },
};

export default async function AdminPage() {
  const membership = await requireMembership();
  const actor = { userId: membership.userId, organizationId: membership.organizationId, role: membership.role };
  const [org, checklist] = await Promise.all([
    withTenant(actor, (tx) => tx.organization.findUniqueOrThrow({ where: { id: membership.organizationId } })),
    getChecklist(actor),
  ]);
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-semibold">{org.name}</h1>
      <p>Signed in as {membership.role.toLowerCase()}.</p>
      {checklist.doneCount < checklist.total && (
        <section className="mt-4" aria-label="Setup checklist">
          <h2 className="font-medium">
            Setup: {checklist.doneCount} of {checklist.total} done
          </h2>
          <ul className="mt-2 flex flex-col gap-1">
            {checklist.steps.map((s) => (
              <li key={s.id}>
                <span aria-hidden>{s.done ? "✓ " : "○ "}</span>
                {s.done ? <span className="text-muted-foreground line-through">{STEPS[s.id].label}</span> : <Link className="underline" href={STEPS[s.id].href}>{STEPS[s.id].label}</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <nav className="mt-4 flex flex-col gap-2 underline">
        <Link href="/admin/properties">Properties</Link>
        <Link href="/admin/calendar">Calendar</Link>
        <Link href="/admin/reservations/new">New booking</Link>
        <Link href="/admin/integrations">Integrations</Link>
        <Link href="/admin/site">Booking site</Link>
      </nav>
    </main>
  );
}
