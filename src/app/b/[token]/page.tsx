import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingConfirmation } from "@/components/site/booking-confirmation";
import { withTenant } from "@/lib/db/tenant";
import { readBookingToken } from "@/lib/email/booking-link";
import { hostFrom, hostSelect, stayFrom, stayPropertySelect } from "@/lib/email/stay";

export const dynamic = "force-dynamic";

// The address is the key to the page: keep it out of search engines and out of other sites' logs.
export const metadata: Metadata = { title: "Your booking", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function GuestBookingPage({ params }: { params: Promise<{ token: string }> }) {
  const found = readBookingToken((await params).token);
  if (!found) notFound();
  const { organizationId, reservationId } = found;
  const data = await withTenant({ organizationId }, async (tx) => {
    const booking = await tx.reservation.findUnique({
      where: { id: reservationId },
      include: { property: { select: stayPropertySelect }, guest: { select: { name: true } } },
    });
    if (!booking) return null;
    const org = await tx.organization.findUnique({ where: { id: organizationId }, select: hostSelect });
    return org ? { booking, org } : null;
  });
  if (!data) notFound();
  return <BookingConfirmation stay={stayFrom(data.booking, "")} host={hostFrom(data.org)} status={data.booking.status} />;
}
