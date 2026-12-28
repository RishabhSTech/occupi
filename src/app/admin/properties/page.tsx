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

export default async function PropertiesPage() {
  const m = await requireMembership();
  const properties = await listProperties({ userId: m.userId, organizationId: m.organizationId, role: m.role });
  const canWrite = can(m.role, "property:write");
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="Properties" />
      {properties.length === 0 ? (
        <EmptyState message="No properties yet. Add your first one below." />
      ) : (
        <ul className="flex flex-col gap-2">
          {properties.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
              <div>
                <Link className="font-medium underline-offset-2 hover:underline" href={`/admin/calendar`}>{p.name}</Link>
                <p className="text-sm text-muted-foreground">{p.city} · {formatINR(Number(p.basePrice))} / night</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={TONE[p.status]}>{p.status.toLowerCase()}</Badge>
                {p.status === "DRAFT" && canWrite && <ActivateButton propertyId={p.id} />}
                {canWrite && <Link className="inline-flex h-11 items-center text-sm underline" href={`/admin/properties/${p.id}/listing`}>Photos and details</Link>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {canWrite && (
        <Card>
          <CardTitle>Add a property</CardTitle>
          <NewPropertyForm />
        </Card>
      )}
    </div>
  );
}
