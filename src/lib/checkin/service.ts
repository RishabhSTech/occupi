/**
 * Web check-in: each adult on a booking gives their ID before arriving. The booker (their booking link) can
 * add, change and remove; someone they forward the group link to can only add their own. Numbers are
 * stored encrypted and photos in private storage; neither is ever sent back to a guest in full.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { withTenant } from "@/lib/db/tenant";
import { decryptForOrg, encryptForOrg } from "@/lib/secrets/crypto";
import { deleteObjects, getObject, putObject, storeConfig } from "@/lib/storage/object-store";
import { contentTypeFor, type IdType, isIdType, maskId, MAX_PHOTO_BYTES, parseIdNumber, sniff } from "./ids";

export type Scope = "booker" | "group";

export type CheckinGuest = { id: string; name: string; isPrimary: boolean; idType: IdType | null; maskedNumber: string; hasPhoto: boolean; done: boolean };

export type Checkin = {
  code: string;
  propertyName: string;
  checkIn: Date;
  adults: number;
  children: number;
  /** Open for a confirmed stay that has not ended. */
  open: boolean;
  photos: boolean;
  guests: CheckinGuest[];
};

const today = (now: Date) => new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);

export const isOpen = (status: string, checkOut: Date, now = new Date()) =>
  (status === "CONFIRMED" || status === "COMPLETED") && checkOut.toISOString().slice(0, 10) >= today(now);

type GuestRow = { id: string; name: string; isPrimary: boolean; idType: string | null; idNumberEnc: string | null; idPhotoKey: string | null; checkedInAt: Date | null };

function view(organizationId: string, g: GuestRow): CheckinGuest {
  return {
    id: g.id,
    name: g.name,
    isPrimary: g.isPrimary,
    idType: isIdType(g.idType) ? g.idType : null,
    maskedNumber: g.idNumberEnc ? maskId(decryptForOrg(organizationId, g.idNumberEnc)) : "",
    hasPhoto: !!g.idPhotoKey,
    done: !!g.checkedInAt,
  };
}

const guestSelect = { id: true, name: true, isPrimary: true, idType: true, idNumberEnc: true, idPhotoKey: true, checkedInAt: true };

const load = (tx: Prisma.TransactionClient, reservationId: string) =>
  tx.reservation.findUnique({
    where: { id: reservationId },
    select: { code: true, status: true, checkIn: true, checkOut: true, adults: true, children: true, property: { select: { name: true } } },
  });

export async function getCheckin(organizationId: string, reservationId: string, now = new Date()): Promise<Checkin | null> {
  const found = await withTenant({ organizationId }, async (tx) => {
    const booking = await load(tx, reservationId);
    if (!booking) return null;
    const guests = await tx.reservationGuest.findMany({ where: { reservationId }, orderBy: [{ isPrimary: "desc" }, { checkedInAt: "asc" }], select: guestSelect });
    return { booking, guests };
  });
  if (!found) return null;
  const { booking } = found;
  return {
    code: booking.code,
    propertyName: booking.property.name,
    checkIn: booking.checkIn,
    adults: booking.adults,
    children: booking.children,
    open: isOpen(booking.status, booking.checkOut, now),
    photos: !!(await storeConfig()),
    guests: found.guests.map((g) => view(organizationId, g)),
  };
}

export type SubmitInput = {
  /** "booker" for the booker's own entry, a guest id to change one, or nothing to add a person. */
  target?: string;
  name: string;
  idType: string;
  idNumber: string;
  photo?: Uint8Array | null;
};

/** A business-rule message the guest is shown. */
const refuse = (message: string): never => {
  throw new Error(message);
};

export async function submitGuestId(organizationId: string, reservationId: string, scope: Scope, input: SubmitInput, now = new Date()): Promise<void> {
  const current = (await getCheckin(organizationId, reservationId, now)) ?? refuse("We could not find that booking.");
  if (!current.open) refuse("Check-in is not open for this booking.");

  const forBooker = input.target === "booker";
  if (scope !== "booker" && input.target) refuse("Only the person who booked can change these details.");
  const existing = forBooker ? current.guests.find((g) => g.isPrimary) : input.target ? (current.guests.find((g) => g.id === input.target && !g.isPrimary) ?? refuse("That guest is no longer on this booking.")) : undefined;

  const name = input.name.trim().replace(/\s+/g, " ").slice(0, 120);
  const photo = input.photo?.length ? input.photo : null;
  if (photo && !current.photos) refuse("Photo upload is not set up yet. Type the ID number instead.");
  if (photo && photo.length > MAX_PHOTO_BYTES) refuse("That file is over 4 MB. Send a smaller photo.");
  const kind = photo ? (sniff(photo) ?? refuse("Send a JPG, PNG or WebP photo, or a PDF.")) : null;

  let number: string | null = null;
  const typed = input.idNumber.trim();
  const idType = isIdType(input.idType) ? input.idType : null;
  if (typed) {
    const parsed = parseIdNumber(idType ?? refuse("Pick the ID type."), typed);
    number = parsed.ok ? parsed.value : refuse(parsed.error);
  }

  // The booker types their details; the others can send just a photo where photos are switched on.
  const photoIsEnough = !forBooker && current.photos;
  if (photoIsEnough) {
    if (!photo && !existing?.hasPhoto && !number) refuse("Add a photo of the ID.");
  } else {
    if (name.length < 2) refuse("Enter the full name as on the ID.");
    if (!idType) refuse("Pick the ID type.");
    // A blank number keeps the one on file, as long as the type has not changed.
    if (!number && !(existing?.maskedNumber && existing.idType === idType)) refuse("Enter the ID number.");
  }

  const key = photo && kind ? `checkin/${organizationId}/${reservationId}/${randomUUID()}.${kind.ext}` : null;
  if (key && photo && kind) await putObject(key, photo, kind.type);

  let replaced: string | null = null;
  try {
    await withTenant({ organizationId }, async (tx) => {
      // One submission at a time per booking, so two phones cannot both take the last place.
      await tx.$queryRaw`select pg_advisory_xact_lock(hashtext(${reservationId}))::text`;
      const rows = await tx.reservationGuest.findMany({ where: { reservationId }, select: guestSelect });
      const row = forBooker ? rows.find((g) => g.isPrimary) : input.target ? rows.find((g) => g.id === input.target) : undefined;
      if (input.target && !forBooker && !row) refuse("That guest is no longer on this booking.");
      const others = rows.filter((g) => !g.isPrimary).length;
      if (!row && !forBooker && others >= Math.max(0, current.adults - 1)) refuse(`All ${current.adults} adults on this booking have already given their ID.`);

      const data = {
        ...(name.length >= 2 ? { name } : {}),
        ...(idType && (number || row?.idType === idType) ? { idType } : {}),
        ...(number ? { idNumberEnc: encryptForOrg(organizationId, number) } : {}),
        ...(key ? { idPhotoKey: key } : {}),
        checkedInAt: now,
      };
      if (row) {
        replaced = key ? row.idPhotoKey : null;
        await tx.reservationGuest.update({ where: { id: row.id }, data });
      } else {
        await tx.reservationGuest.create({ data: { name: `Guest ${others + 2}`, ...data, organizationId, reservationId, isPrimary: forBooker } });
      }
    });
  } catch (error) {
    await deleteObjects([key]);
    throw error;
  }
  await deleteObjects([replaced]);
}

/** Removes an added person, or clears the booker's own ID (the booker stays on the booking). */
export async function removeGuestId(organizationId: string, reservationId: string, guestId: string): Promise<void> {
  const key = await withTenant({ organizationId }, async (tx) => {
    const row = await tx.reservationGuest.findFirst({ where: { id: guestId, reservationId }, select: guestSelect });
    if (!row) return null;
    if (row.isPrimary) {
      await tx.reservationGuest.update({ where: { id: row.id }, data: { idType: null, idNumberEnc: null, idPhotoKey: null, checkedInAt: null } });
    } else {
      await tx.reservationGuest.delete({ where: { id: row.id } });
    }
    return row.idPhotoKey;
  });
  await deleteObjects([key]);
}

/** For the host only: the full number and the photo, which the police register may need. */
export async function readGuestId(organizationId: string, reservationId: string, guestId: string) {
  const row = await withTenant({ organizationId }, (tx) => tx.reservationGuest.findFirst({ where: { id: guestId, reservationId }, select: guestSelect }));
  if (!row) return null;
  return {
    number: row.idNumberEnc ? decryptForOrg(organizationId, row.idNumberEnc) : "",
    photo: row.idPhotoKey ? { bytes: await getObject(row.idPhotoKey), type: contentTypeFor(row.idPhotoKey), ext: row.idPhotoKey.split(".").pop()! } : null,
  };
}
