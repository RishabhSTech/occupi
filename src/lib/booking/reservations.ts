import "server-only";
import { randomInt } from "node:crypto";
import { Prisma, type BookingSource, type Reservation, type ReservationStatus } from "@prisma/client";
import { assertCan, NotFoundError, type Actor } from "@/lib/auth/permissions";
import { differenceInNights, eachNight, MAX_STAY_NIGHTS, toUTCDate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import { quoteStay } from "@/lib/pricing/quote";
import { findAvailableUnitId } from "./availability";

export class InventoryConflictError extends Error {
  constructor() {
    super("Those dates were just taken. Please pick different dates.");
    this.name = "InventoryConflictError";
  }
}

export class GuestConflictError extends Error {
  constructor() {
    super("That email and phone number belong to different guests. Use one guest's details or leave one field blank.");
    this.name = "GuestConflictError";
  }
}

export type CreateReservationInput = {
  propertyId: string;
  unitId?: string;
  checkIn: Date;
  checkOut: Date;
  adults: number;
  children?: number;
  guest: { name: string; email?: string | null; phone?: string | null };
  source?: BookingSource;
  externalReservationId?: string;
  status?: "PENDING" | "CONFIRMED";
  /** Internal (email ingestion): free this OTA's own calendar-sync blocks on these nights first. */
  replaceCalendarBlocks?: boolean;
  financials?: { grossRevenue: number; platformFee: number; hostTax: number; otherCharges: number };
};

const CODE_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Public lookup key later: cryptographic randomness, 6 characters (36^6, about 2.2 billion). */
function generateCode() {
  let rand = "";
  for (let i = 0; i < 6; i++) rand += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
  return `OC-${new Date().getUTCFullYear()}${rand}`;
}

function uniqueViolationOn(error: unknown, ...needles: string[]): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") return false;
  const text = `${error.message} ${JSON.stringify(error.meta ?? {})}`;
  return needles.some((n) => text.includes(n));
}

const isInventoryConflict = (e: unknown) => uniqueViolationOn(e, "unit_id", "unitId");
const isCodeCollision = (e: unknown) => uniqueViolationOn(e, "code");
const isExternalIdDuplicate = (e: unknown) => uniqueViolationOn(e, "external_reservation_id", "externalReservationId");

const clean = (v?: string | null) => (v && v.trim() ? v.trim() : null);

async function upsertGuest(tx: Prisma.TransactionClient, organizationId: string, g: CreateReservationInput["guest"]) {
  const email = clean(g.email)?.toLowerCase() ?? null;
  const phone = clean(g.phone);
  const [byEmail, byPhone] = await Promise.all([
    email ? tx.guest.findFirst({ where: { email }, orderBy: { createdAt: "asc" } }) : null,
    phone ? tx.guest.findFirst({ where: { phone }, orderBy: { createdAt: "asc" } }) : null,
  ]);
  if (byEmail && byPhone && byEmail.id !== byPhone.id) throw new GuestConflictError();
  const existing = byEmail ?? byPhone;
  if (existing) {
    const fill = { ...(email && !existing.email ? { email } : {}), ...(phone && !existing.phone ? { phone } : {}) };
    return Object.keys(fill).length ? tx.guest.update({ where: { id: existing.id }, data: fill }) : existing;
  }
  return tx.guest.create({ data: { organizationId, name: g.name.trim(), email, phone } });
}

/**
 * The one path that creates a booking. Guest, quote, reservation and inventory
 * nights are written in one transaction; the unique (unit_id, date) key is what
 * guarantees no double-booking under concurrency. A repeated
 * (source, externalReservationId) returns the existing reservation.
 */
function assertStayLength(checkIn: Date, checkOut: Date) {
  if (differenceInNights(checkIn, checkOut) > MAX_STAY_NIGHTS) {
    throw new Error(`A stay can be at most ${MAX_STAY_NIGHTS} nights.`);
  }
}

export async function createReservation(actor: Actor, input: CreateReservationInput): Promise<Reservation> {
  assertCan(actor, "reservation:write");
  const checkIn = toUTCDate(input.checkIn);
  const checkOut = toUTCDate(input.checkOut);
  assertStayLength(checkIn, checkOut);
  const nights = eachNight(checkIn, checkOut);
  if (nights.length === 0) throw new Error("Check-out must be after check-in");
  if (!input.guest.name.trim()) throw new Error("A guest name is required.");
  const source = input.source ?? "DIRECT";
  const externalId = clean(input.externalReservationId);

  const findExisting = () =>
    externalId
      ? withTenant(actor, (tx) =>
          tx.reservation.findFirst({ where: { source, externalReservationId: externalId } }),
        )
      : Promise.resolve(null);

  const existing = await findExisting();
  if (existing) return existing;

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return await withTenant(actor, async (tx) => {
        const property = await tx.property.findUnique({ where: { id: input.propertyId }, include: { units: true } });
        if (!property) throw new NotFoundError("Property");
        if (property.status !== "ACTIVE") throw new Error("This property is not open for bookings.");
        if (property.units.length === 0) throw new Error("This property has no bookable unit.");

        let unitId = input.unitId;
        if (input.replaceCalendarBlocks) {
          const freed = await releaseOwnCalendarBlocks(tx, { propertyId: property.id, unitId }, source, nights);
          unitId = unitId ?? freed;
        }
        if (unitId) {
          if (!property.units.some((u) => u.id === unitId)) throw new Error("That unit does not belong to this property.");
        } else {
          unitId = (await findAvailableUnitId(tx, property.id, checkIn, checkOut)) ?? undefined;
          if (!unitId) throw new InventoryConflictError();
        }

        const guest = await upsertGuest(tx, actor.organizationId, input.guest);
        const fin = input.financials;
        const quote = fin ? null : await quoteStay(tx, property.id, checkIn, checkOut);
        const gross = fin ? fin.grossRevenue : quote!.total;

        const created = await tx.reservation.create({
          data: {
            organizationId: actor.organizationId,
            code: generateCode(),
            propertyId: property.id,
            unitId,
            guestId: guest.id,
            checkIn,
            checkOut,
            adults: input.adults,
            children: input.children ?? 0,
            status: input.status ?? "PENDING",
            source,
            externalReservationId: externalId,
            nights: nights.length,
            nightlyRate: fin ? Math.round(gross / nights.length) : quote!.averageNightlyRate,
            subtotal: fin ? gross : quote!.subtotal,
            cleaningFee: fin ? 0 : quote!.cleaningFee,
            taxes: fin ? 0 : quote!.taxes,
            discount: fin ? 0 : quote!.discount,
            total: gross,
            platformFee: fin?.platformFee ?? 0,
            hostTax: fin?.hostTax ?? 0,
            otherCharges: fin?.otherCharges ?? 0,
            hasCustomFinancials: Boolean(fin),
          },
        });
        await tx.reservationGuest.create({
          data: {
            organizationId: actor.organizationId,
            reservationId: created.id,
            name: input.guest.name.trim(),
            email: clean(input.guest.email),
            phone: clean(input.guest.phone),
            isPrimary: true,
          },
        });
        await tx.inventoryNight.createMany({
          data: nights.map((date) => ({ organizationId: actor.organizationId, unitId: unitId!, date, reservationId: created.id })),
        });
        return created;
      });
    } catch (error) {
      if (isInventoryConflict(error)) throw new InventoryConflictError();
      if (isExternalIdDuplicate(error)) {
        const winner = await findExisting();
        if (winner) return winner;
      }
      if (isCodeCollision(error)) continue;
      throw error;
    }
  }
  throw new Error("Could not allocate a booking code. Please try again.");
}

/**
 * Deletes the calendar-sync blocks (not reservations, not manual blocks) that this OTA's feed
 * placed on these nights, for one unit or any unit of the property. Returns the unit that held
 * the most of them, so a booking lands where the OTA already blocked the dates.
 */
async function releaseOwnCalendarBlocks(
  tx: Prisma.TransactionClient,
  where: { propertyId: string; unitId?: string },
  source: BookingSource,
  nights: Date[],
): Promise<string | undefined> {
  const rows = await tx.inventoryNight.findMany({
    where: {
      reservationId: null,
      date: { in: nights },
      feed: { source },
      unit: { propertyId: where.propertyId, ...(where.unitId ? { id: where.unitId } : {}) },
    },
    select: { id: true, unitId: true },
  });
  if (rows.length === 0) return undefined;
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.unitId, (counts.get(r.unitId) ?? 0) + 1);
  const best = [...counts.entries()].sort((x, y) => y[1] - x[1])[0][0];
  await tx.inventoryNight.deleteMany({ where: { id: { in: rows.filter((r) => r.unitId === best).map((r) => r.id) } } });
  return best;
}

async function requireReservation(tx: Prisma.TransactionClient, id: string): Promise<Reservation> {
  const found = await tx.reservation.findUnique({ where: { id } });
  if (!found) throw new NotFoundError("Reservation");
  return found;
}

export async function getReservation(actor: Actor, id: string): Promise<Reservation> {
  assertCan(actor, "reservation:read");
  return withTenant(actor, (tx) => requireReservation(tx, id));
}

export async function listReservations(
  actor: Actor,
  filter: { propertyId?: string; from?: Date; to?: Date; status?: ReservationStatus },
): Promise<Reservation[]> {
  assertCan(actor, "reservation:read");
  return withTenant(actor, (tx) =>
    tx.reservation.findMany({
      where: {
        ...(filter.propertyId ? { propertyId: filter.propertyId } : {}),
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.from ? { checkOut: { gt: toUTCDate(filter.from) } } : {}),
        ...(filter.to ? { checkIn: { lt: toUTCDate(filter.to) } } : {}),
      },
      orderBy: { checkIn: "asc" },
    }),
  );
}

/** PENDING becomes CONFIRMED; confirming a confirmed reservation is a no-op. */
export async function confirmReservation(actor: Actor, id: string): Promise<Reservation> {
  assertCan(actor, "reservation:write");
  return withTenant(actor, async (tx) => {
    const r = await requireReservation(tx, id);
    if (r.status === "CONFIRMED") return r;
    if (r.status !== "PENDING") throw new Error("Only pending reservations can be confirmed.");
    return tx.reservation.update({ where: { id }, data: { status: "CONFIRMED" } });
  });
}

/** True when this call cancelled it; false when it was already cancelled. Frees its nights. */
export async function cancelReservation(actor: Actor, id: string): Promise<boolean> {
  assertCan(actor, "reservation:write");
  return withTenant(actor, async (tx) => {
    const r = await requireReservation(tx, id);
    if (r.status === "CANCELLED") return false;
    if (r.status !== "PENDING" && r.status !== "CONFIRMED") throw new Error("A completed stay cannot be cancelled.");
    const res = await tx.reservation.updateMany({
      where: { id, status: { in: ["PENDING", "CONFIRMED"] } },
      data: { status: "CANCELLED" },
    });
    if (res.count === 0) return false;
    await tx.inventoryNight.deleteMany({ where: { reservationId: id } });
    return true;
  });
}

/** Moves a live reservation to new dates on the same unit. All or nothing: a conflict keeps the original nights. */
export async function updateReservationDates(
  actor: Actor,
  id: string,
  checkIn: Date,
  checkOut: Date,
  opts: { replaceCalendarBlocks?: boolean } = {},
): Promise<Reservation> {
  assertCan(actor, "reservation:write");
  const from = toUTCDate(checkIn);
  const to = toUTCDate(checkOut);
  assertStayLength(from, to);
  const nights = eachNight(from, to);
  if (nights.length === 0) throw new Error("Check-out must be after check-in");
  try {
    return await withTenant(actor, async (tx) => {
      const r = await requireReservation(tx, id);
      if (r.status !== "PENDING" && r.status !== "CONFIRMED") throw new Error("Only a pending or confirmed reservation can change dates.");
      await tx.inventoryNight.deleteMany({ where: { reservationId: id } });
      if (opts.replaceCalendarBlocks) await releaseOwnCalendarBlocks(tx, { propertyId: r.propertyId, unitId: r.unitId }, r.source, nights);
      await tx.inventoryNight.createMany({
        data: nights.map((date) => ({ organizationId: actor.organizationId, unitId: r.unitId, date, reservationId: id })),
      });
      const money = r.hasCustomFinancials
        ? {}
        : await quoteStay(tx, r.propertyId, from, to).then((q) => ({
            nightlyRate: q.averageNightlyRate,
            subtotal: q.subtotal,
            cleaningFee: q.cleaningFee,
            taxes: q.taxes,
            discount: q.discount,
            total: q.total,
          }));
      return tx.reservation.update({ where: { id }, data: { checkIn: from, checkOut: to, nights: nights.length, ...money } });
    });
  } catch (error) {
    if (isInventoryConflict(error)) throw new InventoryConflictError();
    throw error;
  }
}
