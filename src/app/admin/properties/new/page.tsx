import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { PropertyForm } from "@/bo/components/admin/property-form";
import { requireAdminPage } from "@/bo/lib/auth/guards";
import { INVENTORY_ROLES } from "@/bo/lib/auth/roles";

export default async function NewPropertyPage() {
  await requireAdminPage(INVENTORY_ROLES);
  return (
    <AdminPage>
      <Link
        href="/admin/properties"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="size-4" />
        Back to properties
      </Link>

      <div className="mt-4">
        <PageHeader
          title="Add a property"
          description="The basics first. Photos, amenities and prices come after, on the home's own screen."
        />
      </div>

      <div className="mt-6 max-w-3xl">
        <PropertyForm />
      </div>
    </AdminPage>
  );
}
