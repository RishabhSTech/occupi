/**
 * The guest's link to their own booking. It names the business and the booking and carries an HMAC,
 * so it cannot be guessed or changed to read someone else's, and needs no table of its own.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { appUrl } from "./site-url";

function mac(payload: string, purpose = "booking-link"): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`${purpose}:${payload}`).digest("base64url").slice(0, 27);
}

function sign(organizationId: string, reservationId: string, purpose: string): string {
  const payload = Buffer.from(`${organizationId}:${reservationId}`).toString("base64url");
  return `${payload}.${mac(payload, purpose)}`;
}

function read(token: string, purpose: string): { organizationId: string; reservationId: string } | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = Buffer.from(mac(payload, purpose));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const [organizationId, reservationId] = Buffer.from(payload, "base64url").toString().split(":");
  return organizationId && reservationId ? { organizationId, reservationId } : null;
}

export const bookingToken = (organizationId: string, reservationId: string) => sign(organizationId, reservationId, "booking-link");
export const readBookingToken = (token: string) => read(token, "booking-link");

/** The link the booker forwards to the rest of the group: it can only add an ID, and shows nothing else. */
export const groupToken = (organizationId: string, reservationId: string) => sign(organizationId, reservationId, "checkin-group");
export const readGroupToken = (token: string) => read(token, "checkin-group");
export const groupUrl = (organizationId: string, reservationId: string) => appUrl(`/c/${groupToken(organizationId, reservationId)}`);

export const bookingUrl = (organizationId: string, reservationId: string) => appUrl(`/b/${bookingToken(organizationId, reservationId)}`);
