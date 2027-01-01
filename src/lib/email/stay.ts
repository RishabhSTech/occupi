/** One booking as its guest is told about it: used by the emails and the confirmation page. */
import type { EmailHost, EmailStay } from "./guest";
import { appUrl } from "./site-url";

/** What to select from `property` for a guest. */
export const stayPropertySelect = {
  name: true, locationArea: true, city: true, state: true, addressLine: true, checkInFrom: true, checkOutBy: true, isSample: true,
  photos: { orderBy: { position: "asc" as const }, take: 1, select: { url: true } },
};

/** What to select from `organization` to speak as the host. */
export const hostSelect = { name: true, slug: true, brandColor: true, contactPhone: true, contactEmail: true, whatsapp: true };

export function hostFrom(org: { name: string; slug: string; brandColor: string; contactPhone: string; contactEmail: string; whatsapp: string }): EmailHost {
  return { name: org.name, color: org.brandColor, phone: org.contactPhone, whatsapp: org.whatsapp, email: org.contactEmail, siteUrl: appUrl(`/s/${org.slug}`) };
}

/** Joins address parts, dropping one already contained in an earlier part. */
export const joinPlace = (parts: string[]) => parts.filter((p, i) => p && !parts.slice(0, i).some((q) => q.includes(p))).join(", ");

type StayBooking = {
  code: string; checkIn: Date; checkOut: Date; nights: number; adults: number; children: number; source: string;
  total: { toString(): string }; advancePaid: { toString(): string };
  guest: { name: string };
  property: {
    name: string; locationArea: string; city: string; state: string; addressLine: string;
    checkInFrom: string | null; checkOutBy: string | null; photos: { url: string }[];
  };
};

export function stayFrom(booking: StayBooking, viewUrl: string): EmailStay {
  const { property } = booking;
  return {
    guestName: booking.guest.name,
    propertyName: property.name,
    place: joinPlace([property.locationArea, property.city]),
    address: joinPlace([property.addressLine, property.city, property.state]),
    photoUrl: property.photos[0] ? new URL(property.photos[0].url, appUrl("/")).toString() : "",
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    nights: booking.nights,
    adults: booking.adults,
    children: booking.children,
    code: booking.code,
    showMoney: booking.source === "DIRECT" || booking.source === "OTHER",
    total: Number(booking.total),
    advancePaid: Number(booking.advancePaid),
    checkInFrom: property.checkInFrom ?? "",
    checkOutBy: property.checkOutBy ?? "",
    viewUrl,
  };
}
