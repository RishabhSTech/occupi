import Link from "next/link";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { listProperties } from "@/lib/property/properties";
import { ActivateButton } from "./activate-button";
import { NewPropertyForm } from "./new-property-form";

export default async function PropertiesPage() {
  const m = await requireMembership();
  const properties = await listProperties({ userId: m.userId, organizationId: m.organizationId, role: m.role });
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-semibold">Properties</h1>
      {properties.length === 0 ? (
        <p className="mt-4">No properties yet.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {properties.map((p) => (
            <li key={p.id} className="rounded border p-3">
              <Link className="underline" href={`/admin/calendar?property=${p.id}`}>{p.name}</Link>
              {" - "}{p.city}, {p.status.toLowerCase()}, Rs {Number(p.basePrice)}/night
              {p.status === "DRAFT" && can(m.role, "property:write") && <ActivateButton propertyId={p.id} />}
            </li>
          ))}
        </ul>
      )}
      {can(m.role, "property:write") && <NewPropertyForm />}
    </main>
  );
}
