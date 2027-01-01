import "server-only";
import { Prisma, type BookingSource } from "@prisma/client";
import { currentActor } from "@/bo/lib/booking/actor";
import { db } from "@/bo/lib/db";
import { findGuest } from "@/bo/lib/guests/match";
import {
  cancelReservation as cancel,
  confirmReservation as confirm,
  GuestConflictError,
  InventoryConflictError,
} from "@/lib/booking/reservations";
import { eachNight, MAX_STAY_NIGHTS, toUTCDate } from "@/lib/dates";

export { GuestConflictError, InventoryConflictError };

export type UpdateReservationInput = {
  reservationId: string;
  propertyId: string;
  unitId: string;
  checkIn: Date;
  checkOut: Date;
  adults: number;
  children: number;
  guest: { name: string; email?: string | null; phone?: string | null };
  source: BookingSource;
  financials: { grossRevenue: number; platformFee: number; hostTax: number; otherCharges: number };
};

/** Edits everything about a booking. All or nothing: a clash keeps the original nights. */
export async function updateReservation(input: UpdateReservationInput) {
  const actor = await currentActor();
  const checkIn = toUTCDate(input.checkIn);
  const checkOut = toUTCDate(input.checkOut);
  const nights = eachNight(checkIn, checkOut);
  if (nights.length === 0) throw new Error("Checkout must be at least one night after check-in.");
  if (nights.length > MAX_STAY_NIGHTS) throw new Error(`A stay can be at most ${MAX_STAY_NIGHTS} nights.`);

  try {
    return await db.$transaction(async (tx) => {
      const existing = await tx.reservation.findUnique({ where: { id: input.reservationId }, select: { status: true } });
      if (!existing) throw new Error("That booking no longer exists.");
      if (existing.status === "CANCELLED") throw new Error("Cancelled bookings cannot be edited.");
      const unit = await tx.unit.findFirst({ where: { id: input.unitId, propertyId: input.propertyId }, select: { id: true } });
      if (!unit) throw new Error("That unit does not belong to the selected property.");

      const email = input.guest.email?.trim().toLowerCase() || null;
      const phone = input.guest.phone?.trim() || null;
      const name = input.guest.name.trim();
      const found = await findGuest(tx, { email, phone });
      const guest = found
        ? await tx.guest.update({ where: { id: found.id }, data: { name, email: email ?? found.email, phone: phone ?? found.phone } })
        : await tx.guest.create({ data: { organizationId: actor.organizationId, name, email, phone } });

      await tx.inventoryNight.deleteMany({ where: { reservationId: input.reservationId } });
      await tx.inventoryNight.createMany({
        data: nights.map((date) => ({ organizationId: actor.organizationId, unitId: unit.id, date, reservationId: input.reservationId })),
      });
      // Change the booker's row in place: the IDs collected at web check-in must survive an edit.
      const booker = await tx.reservationGuest.findFirst({ where: { reservationId: input.reservationId, isPrimary: true }, select: { id: true } });
      if (booker) await tx.reservationGuest.update({ where: { id: booker.id }, data: { name, email, phone } });
      else await tx.reservationGuest.create({ data: { organizationId: actor.organizationId, reservationId: input.reservationId, name, email, phone, isPrimary: true } });
      const gross = input.financials.grossRevenue;
      return tx.reservation.update({
        where: { id: input.reservationId },
        data: {
          propertyId: input.propertyId,
          unitId: unit.id,
          guestId: guest.id,
          checkIn,
          checkOut,
          adults: input.adults,
          children: input.children,
          source: input.source,
          nights: nights.length,
          nightlyRate: Math.round(gross / nights.length),
          subtotal: gross,
          cleaningFee: 0,
          taxes: 0,
          discount: 0,
          total: gross,
          platformFee: input.financials.platformFee,
          hostTax: input.financials.hostTax,
          otherCharges: input.financials.otherCharges,
          hasCustomFinancials: true,
        },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new InventoryConflictError();
    throw error;
  }
}

export async function confirmReservation(id: string, _options?: { notifyGuest?: boolean }) {
  void _options;
  await confirm(await currentActor(), id);
  return true;
}

export async function cancelReservation(id: string): Promise<boolean> {
  return cancel(await currentActor(), id);
}
