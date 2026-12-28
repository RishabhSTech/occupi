import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { listProperties } from "@/lib/property/properties";
import { BookingForm } from "./booking-form";

export default async function NewBookingPage() {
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
        <BookingForm properties={properties.map((p) => ({ id: p.id, name: p.name }))} />
      )}
    </main>
  );
}
