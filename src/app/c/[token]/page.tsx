import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GroupCheckin } from "@/components/site/checkin-form";
import { getCheckin } from "@/lib/checkin/service";
import { readGroupToken } from "@/lib/email/booking-link";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Web check-in", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function GroupCheckinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = readGroupToken(token);
  if (!found) notFound();
  const checkin = await getCheckin(found.organizationId, found.reservationId);
  if (!checkin) notFound();

  return (
    <main className="min-h-dvh bg-neutral-100 px-4 py-8 text-neutral-900 sm:py-12">
      <div className="mx-auto w-full max-w-xl">
        <h1 className="text-3xl font-semibold tracking-tight">Web check-in</h1>
        <p className="mt-2 text-neutral-600">{checkin.propertyName}. Add your own government ID.</p>
        <div className="mt-6">
          {!checkin.open ? (
            <p className="rounded-2xl border border-neutral-200 bg-white p-6">Check-in is not open for this booking.</p>
          ) : checkin.guests.filter((g) => !g.isPrimary).length >= checkin.adults - 1 ? (
            <p className="rounded-2xl border border-neutral-200 bg-white p-6">Everyone on this booking has given their ID.</p>
          ) : (
            <GroupCheckin token={token} photos={checkin.photos} />
          )}
        </div>
        <p className="mt-8 text-xs text-neutral-500">Your ID goes only to your host, who needs it for their guest register.</p>
      </div>
    </main>
  );
}
