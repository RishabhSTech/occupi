import "server-only";
import { Prisma, type BookingSource, type EmailClassification, type ProcessedEmailStatus } from "@prisma/client";
import { alertOwners } from "@/lib/alerts/owners";
import type { Actor } from "@/lib/auth/permissions";
import {
  cancelReservation,
  confirmReservation,
  createReservation,
  GuestConflictError,
  InventoryConflictError,
  updateReservationDates,
} from "@/lib/booking/reservations";
import { addDays, differenceInNights, MAX_STAY_NIGHTS, parseISODate, toISODate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import type { EmailSender } from "@/lib/email/send";
import { OTA_LABELS } from "@/lib/ical/feeds";
import { reserveParse, type ExtractedBookingInfo, type Extractor } from "./extract";
import { matchPropertyByHint } from "./match-property";
import { sourceFromAddress } from "./sender";
import type { InboundEmail } from "./types";

export type IngestOutcome = {
  status: "PROCESSED" | "NEEDS_REVIEW" | "FAILED" | "SKIPPED";
  reservationId?: string;
  reason?: string;
};

export const MIN_CONFIDENCE = 0.7;
const IN_PROGRESS = "In progress";
const CLAIM_STALE_MS = 10 * 60 * 1000;
const DOUBLE_BOOKING = "Possible double-booking: those dates are already reserved on this property.";
const MAX_SPAN_DAYS = 730;

type Fields = {
  classification?: EmailClassification;
  confidence?: number | null;
  source?: BookingSource | null;
  reservationId?: string | null;
  summary?: string;
};

function strictDate(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = parseISODate(value);
  return Number.isNaN(date.getTime()) || toISODate(date) !== value ? null : date;
}

const isP2002 = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** Reads one OTA email and, when it is clearly a booking event, creates, moves or cancels the reservation. */
export async function ingestEmail(
  organizationId: string,
  email: InboundEmail,
  deps: { extractor: Extractor; now?: Date; sender?: EmailSender },
): Promise<IngestOutcome> {
  const ctx = { organizationId };
  const now = deps.now ?? new Date();
  // Email content never chooses who acts: a fixed system actor of this organization does.
  const actor: Actor = { userId: "system:email-ingest", organizationId, role: "OWNER" };
  const source = sourceFromAddress(email.from);

  const claim = await claimEmail(organizationId, email, source);
  if (claim.skipped) return { status: "SKIPPED" };

  const finish = async (status: ProcessedEmailStatus, error: string | null, fields: Fields = {}): Promise<IngestOutcome> => {
    await withTenant(ctx, (tx) =>
      tx.processedEmail.update({
        where: { id: claim.id },
        data: {
          status,
          error,
          ...(fields.classification ? { classification: fields.classification } : {}),
          confidence: fields.confidence ?? null,
          reservationId: fields.reservationId ?? null,
          summary: (fields.summary ?? "").slice(0, 500),
        },
      }),
    );
    return {
      status,
      ...(fields.reservationId ? { reservationId: fields.reservationId } : {}),
      ...(error ? { reason: error } : {}),
    };
  };
  const setAside = (reason: string, fields: Fields = {}) => finish("NEEDS_REVIEW", reason, fields);

  try {
    if (!source) return await setAside("Could not determine which OTA this email is from.");
    const label = OTA_LABELS[source];

    const reserved = await withTenant(ctx, (tx) => reserveParse(tx, organizationId, now));
    if (!reserved.ok) return await setAside("The monthly limit for reading emails was reached, so this one was not read.");

    let ex: ExtractedBookingInfo;
    try {
      ex = await deps.extractor.extract({ source, subject: email.subject, body: email.text, receivedAt: email.receivedAt });
    } catch (error) {
      return await finish("FAILED", (error instanceof Error ? error.message : "Could not read this email").slice(0, 200));
    }
    const fields: Fields = { classification: ex.classification, confidence: ex.confidence, summary: ex.messageBody };

    if (ex.classification === "OTHER") return await finish("PROCESSED", null, fields);
    if (ex.classification === "INQUIRY") return await setAside(`Guest message: answer it in the ${label} app.`, fields);
    if (ex.confidence < MIN_CONFIDENCE) return await setAside("Looked like a booking email, but I was not sure enough to act on it.", fields);

    const checkIn = strictDate(ex.checkIn);
    const checkOut = strictDate(ex.checkOut);
    const externalId = ex.externalReservationId?.trim() || null;

    const existing = await withTenant(ctx, async (tx) => {
      if (externalId) return tx.reservation.findFirst({ where: { source, externalReservationId: externalId } });
      if (ex.guestEmail && checkIn) {
        return tx.reservation.findFirst({
          where: { source, guest: { email: ex.guestEmail.trim().toLowerCase() }, checkIn: { gte: addDays(checkIn, -5), lte: addDays(checkIn, 5) } },
          orderBy: { createdAt: "desc" },
        });
      }
      return null;
    });

    if (ex.classification === "BOOKING_CANCELLED") {
      if (!existing) return await setAside("Cancellation email, but no matching reservation was found. Please check manually.", fields);
      await cancelReservation(actor, existing.id);
      return await finish("PROCESSED", null, { ...fields, reservationId: existing.id });
    }

    if (!checkIn || !checkOut) return await setAside("The email did not have clear check-in and check-out dates.", fields);
    if (checkOut <= checkIn) return await setAside("The check-out date was not after the check-in date.", fields);
    if (differenceInNights(checkIn, checkOut) > MAX_STAY_NIGHTS) return await setAside(`The stay was longer than ${MAX_STAY_NIGHTS} nights.`, fields);
    if (Math.abs(differenceInNights(email.receivedAt, checkIn)) > MAX_SPAN_DAYS) return await setAside("The check-in date is more than two years away from the email date.", fields);

    if (existing) {
      if (existing.status === "CANCELLED") return await setAside("This reservation was cancelled earlier, so a later confirmation was not applied. Please check manually.", fields);
      if (existing.status !== "PENDING" && existing.status !== "CONFIRMED") return await setAside("This stay is already completed.", fields);
      if (existing.checkIn.getTime() !== checkIn.getTime() || existing.checkOut.getTime() !== checkOut.getTime()) {
        await updateReservationDates(actor, existing.id, checkIn, checkOut, { replaceCalendarBlocks: true });
      }
      if (existing.status === "PENDING") await confirmReservation(actor, existing.id);
      return await finish("PROCESSED", null, { ...fields, reservationId: existing.id });
    }

    const property = ex.propertyHint ? await withTenant(ctx, (tx) => matchPropertyByHint(tx, ex.propertyHint!)) : null;
    if (!property) return await setAside("Could not confidently match this booking to one of your properties.", fields);

    const created = await createReservation(actor, {
      propertyId: property.propertyId,
      checkIn,
      checkOut,
      adults: Math.min(Math.max(Math.round(ex.guestsCount ?? 1), 1), 50),
      guest: { name: ex.guestName?.trim() || "Guest", email: ex.guestEmail, phone: ex.guestPhone },
      source,
      externalReservationId: externalId ?? undefined,
      status: "CONFIRMED",
      ...(ex.amountTotal && ex.amountTotal > 0 ? { financials: { grossRevenue: ex.amountTotal, platformFee: 0, hostTax: 0, otherCharges: 0 } } : {}),
      replaceCalendarBlocks: true,
    });
    return await finish("PROCESSED", null, { ...fields, reservationId: created.id });
  } catch (error) {
    if (error instanceof InventoryConflictError) {
      if (claim.previousError !== DOUBLE_BOOKING) {
        await alertOwners(
          organizationId,
          "Possible double booking from an OTA email",
          `A ${source ? OTA_LABELS[source] : "booking"} email was for dates that are already reserved. Nothing was overwritten. Please check your bookings.`,
          deps.sender,
          { severity: "CRITICAL", path: "/admin/calendar" },
        );
      }
      return finish("FAILED", DOUBLE_BOOKING);
    }
    if (error instanceof GuestConflictError) return setAside("The guest's email and phone match two different guests. Please check manually.");
    // Deliberately thrown plain errors carry a user-safe reason (property not open, no unit, ...).
    if (error instanceof Error && error.constructor === Error) return setAside(error.message.slice(0, 200));
    console.error("[ingest] unexpected failure", error instanceof Error ? error.message : "unknown");
    return finish("FAILED", "Unexpected error while reading this email");
  }
}

type Claim = { skipped: true } | { skipped: false; id: string; previousError: string | null };

/**
 * Takes the email's processed_email row before any work, so two deliveries at once cannot both act.
 * A finished row (PROCESSED / NEEDS_REVIEW) means skip; a FAILED row is retried, unless another
 * worker is still on it.
 */
async function claimEmail(organizationId: string, email: InboundEmail, source: BookingSource | null): Promise<Claim> {
  const ctx = { organizationId };
  const create = () =>
    withTenant(ctx, (tx) =>
      tx.processedEmail.create({
        data: {
          organizationId,
          emailMessageId: email.messageId,
          receivedAt: email.receivedAt,
          fromAddress: email.from.slice(0, 320),
          subject: email.subject.slice(0, 300),
          source,
          classification: "OTHER",
          status: "FAILED",
          error: IN_PROGRESS,
        },
        select: { id: true },
      }),
    );
  let previousError: string | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const row = await create();
      return { skipped: false, id: row.id, previousError };
    } catch (error) {
      if (!isP2002(error)) throw error;
      const existing = await withTenant(ctx, (tx) => tx.processedEmail.findFirst({ where: { emailMessageId: email.messageId } }));
      if (!existing) continue;
      if (existing.status !== "FAILED") return { skipped: true };
      if (existing.error === IN_PROGRESS && Date.now() - existing.createdAt.getTime() < CLAIM_STALE_MS) return { skipped: true };
      const removed = await withTenant(ctx, (tx) => tx.processedEmail.deleteMany({ where: { id: existing.id, status: "FAILED" } }));
      if (removed.count === 0) return { skipped: true };
      previousError = existing.error;
    }
  }
  return { skipped: true };
}
