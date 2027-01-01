import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingConfirmation } from "@/components/site/booking-confirmation";
import { getCheckin } from "@/lib/checkin/service";
import { getStayInfo } from "@/lib/stay/info";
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
      include: { property: { select: { ...stayPropertySelect, houseRules: true } }, guest: { select: { name: true } } },
    });
    if (!booking) return null;
    const org = await tx.organization.findUnique({ where: { id: organizationId }, select: hostSelect });
    return org ? { booking, org } : null;
  });
  if (!data) notFound();
  // Wi-Fi, house rules and check-in are only for a confirmed stay that has not ended.
  const { booking } = data;
  const checkin = await getCheckin(organizationId, reservationId);
  const details = checkin?.open
    ? {
        ...(await getStayInfo(organizationId, booking.propertyId)),
        houseRules: booking.property.houseRules,
        checkinHref: `/b/${(await params).token}/checkin`,
        idsDone: checkin.guests.filter((g) => g.done).length,
      }
    : undefined;
  return <BookingConfirmation stay={stayFrom(booking, "")} host={hostFrom(data.org)} status={booking.status} details={details} />;
}
