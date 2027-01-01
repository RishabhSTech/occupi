import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookerCheckin } from "@/components/site/checkin-form";
import { getCheckin } from "@/lib/checkin/service";
import { groupUrl, readBookingToken } from "@/lib/email/booking-link";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Web check-in", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function CheckinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = readBookingToken(token);
  if (!found) notFound();
  const checkin = await getCheckin(found.organizationId, found.reservationId);
  if (!checkin) notFound();
  const done = checkin.guests.filter((g) => g.done).length;

  return (
    <main className="min-h-dvh bg-neutral-100 px-4 py-8 text-neutral-900 sm:py-12">
      <div className="mx-auto w-full max-w-xl">
        <Link href={`/b/${token}`} className="text-sm font-semibold underline">Back to your booking</Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">Web check-in</h1>
        <p className="mt-2 text-neutral-600">{checkin.propertyName}. Each adult gives a government ID before arriving.</p>
        {!checkin.open ? (
          <p className="mt-6 rounded-2xl border border-neutral-200 bg-white p-6">Check-in opens once your booking is confirmed, and closes when your stay ends.</p>
        ) : (
          <>
            <p className="mt-4 rounded-lg bg-white p-4 text-sm font-semibold">{done >= checkin.adults ? "All done. Your host has every ID." : `${done} of ${checkin.adults} adults done`}</p>
            <div className="mt-6">
              <BookerCheckin token={token} adults={checkin.adults} photos={checkin.photos} guests={checkin.guests} groupUrl={groupUrl(found.organizationId, found.reservationId)} />
            </div>
          </>
        )}
        <p className="mt-8 text-xs text-neutral-500">Your ID goes only to your host, who needs it for their guest register. Ask them to delete it after your stay if you wish.</p>
      </div>
    </main>
  );
}
