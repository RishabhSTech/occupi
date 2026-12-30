import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { toISODate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import { listProperties } from "@/lib/property/properties";
import { BookingForm } from "./booking-form";

const iso = (v?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? "") ? v : undefined);

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<{ propertyId?: string; checkIn?: string; checkOut?: string; enquiry?: string }> }) {
  const defaults = await searchParams;
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const properties = (await listProperties(actor)).filter((p) => p.status === "ACTIVE");
  // Guest details come from the stored request, so they never travel in the address.
  const enquiryId = defaults.enquiry;
  const enquiry = enquiryId && can(m.role, "reservation:write")
    ? await withTenant(actor, (tx) => tx.enquiry.findUnique({ where: { id: enquiryId } }))
    : null;
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="Add a booking" description="For a walk-in, a phone call or a WhatsApp message." />
      {!can(m.role, "reservation:write") ? (
        <EmptyState message="Your role cannot create bookings." />
      ) : properties.length === 0 ? (
        <EmptyState message="No home is live yet. Make one live before adding a booking." action={{ href: "/admin/properties", label: "Open properties" }} />
      ) : (
        <BookingForm
          properties={properties.map((p) => ({ id: p.id, name: p.name }))}
          defaults={enquiry
            ? { propertyId: enquiry.propertyId, checkIn: toISODate(enquiry.checkIn), checkOut: toISODate(enquiry.checkOut), name: enquiry.guestName, phone: enquiry.guestPhone, email: enquiry.guestEmail, adults: enquiry.guests, enquiryId: enquiry.id }
            : { propertyId: defaults.propertyId, checkIn: iso(defaults.checkIn), checkOut: iso(defaults.checkOut) }}
        />
      )}
    </div>
  );
}
