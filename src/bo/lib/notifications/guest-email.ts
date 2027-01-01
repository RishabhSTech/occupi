import "server-only";
import { currentMembership, db } from "@/bo/lib/db";
import {
  GUEST_TEMPLATES, renderGuestEmail, sampleStay, templatesFor, type EmailHost, type EmailStay, type GuestTemplateKey,
} from "@/lib/email/guest";
import { getEmailSender, type EmailSender } from "@/lib/email/send";
import { appUrl } from "@/lib/email/site-url";

/** Guest emails leave from Occupi's own mailbox, so each business gets a ceiling. */
export const DAILY_GUEST_EMAIL_LIMIT = 50;
const SENT_ACTION = "GUEST_EMAIL_SENT";

async function emailHost(): Promise<EmailHost> {
  const membership = await currentMembership();
  if (!membership) throw new Error("No business is selected for this request.");
  const org = await db.organization.findUniqueOrThrow({
    where: { id: membership.organizationId },
    select: { name: true, slug: true, brandColor: true, contactPhone: true, contactEmail: true, whatsapp: true },
  });
  return { name: org.name, color: org.brandColor, phone: org.contactPhone, whatsapp: org.whatsapp, email: org.contactEmail, siteUrl: appUrl(`/s/${org.slug}`) };
}

const propertySelect = {
  name: true, locationArea: true, city: true, state: true, addressLine: true, checkInFrom: true, checkOutBy: true, isSample: true,
  photos: { orderBy: { position: "asc" as const }, take: 1, select: { url: true } },
};

const unique = (parts: string[]) => parts.filter((p, i) => p && !parts.slice(0, i).some((q) => q.includes(p))).join(", ");

async function bookingForEmail(reservationId: string) {
  const booking = await db.reservation.findUnique({
    where: { id: reservationId },
    include: { property: { select: propertySelect }, guest: { select: { id: true, name: true, email: true } } },
  });
  if (!booking) return null;
  const { property, guest } = booking;
  const stay: EmailStay = {
    guestName: guest.name,
    propertyName: property.name,
    place: unique([property.locationArea, property.city]),
    address: unique([property.addressLine, property.city, property.state]),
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
  };
  const templates = templatesFor({ status: booking.status, showMoney: stay.showMoney, advancePaid: stay.advancePaid });
  return { booking, stay, templates, sample: property.isSample, to: guest.email?.trim() ?? "" };
}

/** Why this booking's guest cannot be emailed, in words for the host. */
function blockedReason(found: { to: string; sample: boolean; templates: GuestTemplateKey[] }, host: EmailHost): string | null {
  if (!found.templates.length) return "There is no email for a booking in this state.";
  if (found.sample || found.to.endsWith("@example.com")) return "This is test data, so nothing is sent.";
  if (!found.to) return "This booking has no guest email. Add one with Edit.";
  if (!host.email) return "Add a contact email under Settings, Business and website, so the guest's reply reaches you.";
  return null;
}

export async function previewGuestEmail(reservationId: string, requested?: GuestTemplateKey) {
  const found = await bookingForEmail(reservationId);
  if (!found) return null;
  const host = await emailHost();
  const template = requested && found.templates.includes(requested) ? requested : found.templates[0];
  const rendered = template ? renderGuestEmail(template, found.stay, host) : null;
  return {
    to: found.to,
    template: template ?? null,
    templates: found.templates.map((key) => ({ key, label: GUEST_TEMPLATES[key] })),
    subject: rendered?.subject ?? "",
    html: rendered?.html ?? "",
    blocked: blockedReason(found, host),
    propertyId: found.booking.propertyId,
  };
}

export type SendGuestEmailResult = { ok: true; to: string; subject: string } | { ok: false; status: 404 | 409 | 429 | 502; error: string };

/** Sends one template to the guest on the booking (never to a typed address) and records it. */
export async function sendGuestEmail(
  args: { reservationId: string; template: GuestTemplateKey; user: { id: string; name: string } },
  sender?: EmailSender,
): Promise<SendGuestEmailResult> {
  const found = await bookingForEmail(args.reservationId);
  if (!found) return { ok: false, status: 404, error: "That booking no longer exists." };
  const host = await emailHost();
  const blocked = blockedReason(found, host);
  if (blocked) return { ok: false, status: 409, error: blocked };
  if (!found.templates.includes(args.template)) return { ok: false, status: 409, error: "That email doesn't fit this booking any more. Close and open it again." };

  const since = new Date(Date.now() - 86_400_000);
  if ((await db.auditLog.count({ where: { action: SENT_ACTION, createdAt: { gt: since } } })) >= DAILY_GUEST_EMAIL_LIMIT) {
    return { ok: false, status: 429, error: `You've sent ${DAILY_GUEST_EMAIL_LIMIT} guest emails in the last day. Try again tomorrow.` };
  }

  const email = renderGuestEmail(args.template, found.stay, host);
  let failed = false;
  try {
    await (sender ?? getEmailSender()).send(found.to, email.subject, email.text, { html: email.html, fromName: host.name, replyTo: host.email, bcc: host.email });
  } catch (error) {
    console.error("[guest-email] send failed", error instanceof Error ? error.message : "unknown error");
    failed = true;
  }

  const { booking } = found;
  await db.message.create({
    data: {
      reservationId: booking.id, guestId: booking.guestId, channel: "EMAIL", direction: "OUTBOUND", templateKey: args.template,
      subject: email.subject, body: email.text, status: failed ? "FAILED" : "SENT", sentAt: failed ? null : new Date(),
    },
  });
  if (failed) return { ok: false, status: 502, error: "The email could not be sent. Please try again." };
  await db.auditLog.create({
    data: {
      userId: args.user.id, userName: args.user.name, action: SENT_ACTION, entityType: "Reservation", entityId: booking.id, reservationId: booking.id,
      summary: `"${GUEST_TEMPLATES[args.template]}" emailed to ${found.to} by ${args.user.name}`,
    },
  });
  return { ok: true, to: found.to, subject: email.subject };
}

/** Every template as this business's guests would see it, filled with a made-up stay. */
export async function templatePreviews() {
  const host = await emailHost();
  const property = await db.property.findFirst({ select: propertySelect, orderBy: [{ isSample: "asc" }, { createdAt: "asc" }] });
  const stay = sampleStay(
    property
      ? { name: property.name, place: unique([property.locationArea, property.city]), address: unique([property.addressLine, property.city, property.state]), checkInFrom: property.checkInFrom ?? "", checkOutBy: property.checkOutBy ?? "" }
      : {},
  );
  return {
    hasReplyAddress: Boolean(host.email),
    templates: (Object.keys(GUEST_TEMPLATES) as GuestTemplateKey[]).map((key) => {
      const email = renderGuestEmail(key, stay, host);
      return { key, label: GUEST_TEMPLATES[key], subject: email.subject, html: email.html };
    }),
  };
}
