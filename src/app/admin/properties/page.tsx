import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { formatINR } from "@/lib/format";
import { listProperties } from "@/lib/property/properties";
import { ActivateButton } from "./activate-button";
import { NewPropertyForm } from "./new-property-form";

const TONE = { ACTIVE: "success", DRAFT: "warning", ARCHIVED: "neutral" } as const;
const STATUS = { ACTIVE: "Live", DRAFT: "Draft", ARCHIVED: "Archived" } as const;

export default async function PropertiesPage() {
  const m = await requireMembership();
  const properties = await listProperties({ userId: m.userId, organizationId: m.organizationId, role: m.role });
  const canWrite = can(m.role, "property:write");
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <PageHeader title="Properties" description="A home appears on your booking site once it is live." />
      {properties.length === 0 ? (
        <EmptyState message="No homes yet. Add your first one below." />
      ) : (
        <ul className="flex flex-col gap-3">
          {properties.map((p) => (
            <li key={p.id} className="panel flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-xl font-semibold">{p.name}</span>
                  <Badge tone={TONE[p.status]}>{STATUS[p.status]}</Badge>
                </p>
                <p className="text-muted-foreground">{p.city}, {formatINR(Number(p.basePrice))} a night, sleeps {p.maxGuests}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link className="btn btn-secondary" href="/admin/calendar">Calendar</Link>
                {canWrite && <Link className="btn btn-secondary" href={`/admin/properties/${p.id}/listing`}>Photos and details</Link>}
                {p.status === "DRAFT" && canWrite && <ActivateButton propertyId={p.id} />}
              </div>
            </li>
          ))}
        </ul>
      )}
      {canWrite && (
        <Card>
          <CardTitle>Add a home</CardTitle>
          <NewPropertyForm />
        </Card>
      )}
    </div>
  );
}
