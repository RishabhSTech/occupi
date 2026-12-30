import "server-only";
import type { BookingSource } from "@prisma/client";
import { currentActor } from "@/bo/lib/booking/actor";
import { db } from "@/bo/lib/db";
import { createReservation } from "@/lib/booking/reservations";

export type ManualBookingInput = {
  propertyId: string;
  unitId: string;
  checkIn: Date;
  checkOut: Date;
  adults: number;
  children: number;
  guest: { name: string; email: string | null; phone: string | null };
  source: BookingSource;
  status: "PENDING" | "CONFIRMED";
  grossRevenue: number;
  platformFee: number;
  hostTax: number;
  otherCharges: number;
  advancePaid?: number;
  internalNotes?: string;
  notifyGuest: boolean;
};

/** A booking the team adds by hand. Same booking path as the website, so nights are never sold twice. */
export async function addManualBooking(input: ManualBookingInput, by: { userId: string; userName: string }) {
  const reservation = await createReservation(await currentActor(), {
    propertyId: input.propertyId,
    unitId: input.unitId,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    adults: input.adults,
    children: input.children,
    guest: input.guest,
    source: input.source,
    status: input.status,
    financials: {
      grossRevenue: input.grossRevenue,
      platformFee: input.platformFee,
      hostTax: input.hostTax,
      otherCharges: input.otherCharges,
    },
  });
  const notes = input.internalNotes?.trim();
  const advance = input.advancePaid && input.advancePaid > 0 ? input.advancePaid : 0;
  if (notes || advance) {
    await db.reservation.update({
      where: { id: reservation.id },
      data: { ...(notes ? { internalNotes: notes } : {}), ...(advance ? { advancePaid: advance } : {}) },
    });
  }
  await db.auditLog.create({
    data: {
      userId: by.userId,
      userName: by.userName,
      action: input.status === "CONFIRMED" ? "RESERVATION_CONFIRMED" : "RESERVATION_CREATED",
      entityType: "Reservation",
      entityId: reservation.id,
      reservationId: reservation.id,
      summary: `${reservation.code} added manually for ${input.guest.name}`,
    },
  });
  return { id: reservation.id, code: reservation.code, reservation };
}
