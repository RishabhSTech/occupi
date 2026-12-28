import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { listProperties } from "@/lib/property/properties";
import { BookingForm } from "./booking-form";

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<{ propertyId?: string; checkIn?: string; checkOut?: string }> }) {
  const defaults = await searchParams;
  const m = await requireMembership();
  const properties = (await listProperties({ userId: m.userId, organizationId: m.organizationId, role: m.role })).filter((p) => p.status === "ACTIVE");
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-semibold">New booking</h1>
      {!can(m.role, "reservation:write") ? (
        <p className="mt-4">Your role cannot create bookings.</p>
      ) : properties.length === 0 ? (
        <p className="mt-4">No active properties. Activate a property first.</p>
      ) : (
        <BookingForm properties={properties.map((p) => ({ id: p.id, name: p.name }))} defaults={{ propertyId: defaults.propertyId, checkIn: /^\d{4}-\d{2}-\d{2}$/.test(defaults.checkIn ?? "") ? defaults.checkIn : undefined, checkOut: /^\d{4}-\d{2}-\d{2}$/.test(defaults.checkOut ?? "") ? defaults.checkOut : undefined }} />
      )}
    </main>
  );
}
