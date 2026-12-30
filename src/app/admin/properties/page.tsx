import { Plus } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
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
    <div className="flex flex-col gap-4">
      <PageHeader title="Homes" description="Add each home here. It appears on your booking site once it is live." />
      {properties.length === 0 ? (
        <EmptyState message="No homes yet. Add your first one below." />
      ) : (
        <div className="panel overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Home</th><th scope="col">Status</th><th scope="col" className="!text-right">Price a night</th>
                <th scope="col" className="!text-right">Sleeps</th><th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {properties.map((p) => (
                <tr key={p.id}>
                  <td><span className="block font-semibold">{p.name}</span><span className="block text-xs text-muted-foreground">{p.city}</span></td>
                  <td><Badge tone={p.isSample ? "warning" : TONE[p.status]}>{p.isSample ? "Test" : STATUS[p.status]}</Badge></td>
                  <td className="text-right whitespace-nowrap tabular-nums">{formatINR(Number(p.basePrice))}</td>
                  <td className="text-right tabular-nums">{p.maxGuests}</td>
                  <td>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Link className="btn btn-secondary btn-sm" href="/admin/calendar">Calendar</Link>
                      {canWrite && <Link className="btn btn-secondary btn-sm" href={`/admin/properties/${p.id}/listing`}>Photos and details</Link>}
                      {p.status === "DRAFT" && canWrite && <ActivateButton propertyId={p.id} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {canWrite && (
        <details className="panel max-w-4xl" open={properties.length === 0}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 font-semibold [&::-webkit-details-marker]:hidden">
            <Plus className="size-4" aria-hidden /> Add a home
          </summary>
          <div className="border-t border-border p-4 pt-0">
            <NewPropertyForm />
          </div>
        </details>
      )}
    </div>
  );
}
