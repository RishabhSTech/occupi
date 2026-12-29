import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { listProperties } from "@/lib/property/properties";
import { BookingForm } from "./booking-form";

const iso = (v?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? "") ? v : undefined);

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<{ propertyId?: string; checkIn?: string; checkOut?: string }> }) {
  const defaults = await searchParams;
  const m = await requireMembership();
  const properties = (await listProperties({ userId: m.userId, organizationId: m.organizationId, role: m.role })).filter((p) => p.status === "ACTIVE");
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <PageHeader title="Add a booking" description="For a walk-in, a phone call or a WhatsApp message." />
      {!can(m.role, "reservation:write") ? (
        <EmptyState message="Your role cannot create bookings." />
      ) : properties.length === 0 ? (
        <EmptyState message="No home is live yet. Make one live before adding a booking." action={{ href: "/admin/properties", label: "Open properties" }} />
      ) : (
        <BookingForm properties={properties.map((p) => ({ id: p.id, name: p.name }))} defaults={{ propertyId: defaults.propertyId, checkIn: iso(defaults.checkIn), checkOut: iso(defaults.checkOut) }} />
      )}
    </div>
  );
}
