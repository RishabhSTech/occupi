/**
 * The guest's link to their own booking. It names the business and the booking and carries an HMAC,
 * so it cannot be guessed or changed to read someone else's, and needs no table of its own.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { appUrl } from "./site-url";

function mac(payload: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`booking-link:${payload}`).digest("base64url").slice(0, 27);
}

export function bookingToken(organizationId: string, reservationId: string): string {
  const payload = Buffer.from(`${organizationId}:${reservationId}`).toString("base64url");
  return `${payload}.${mac(payload)}`;
}

export function readBookingToken(token: string): { organizationId: string; reservationId: string } | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = Buffer.from(mac(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const [organizationId, reservationId] = Buffer.from(payload, "base64url").toString().split(":");
  return organizationId && reservationId ? { organizationId, reservationId } : null;
}

export const bookingUrl = (organizationId: string, reservationId: string) => appUrl(`/b/${bookingToken(organizationId, reservationId)}`);
