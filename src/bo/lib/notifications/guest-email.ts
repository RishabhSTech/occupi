import "server-only";
import { currentMembership, db } from "@/bo/lib/db";
import { alertOwners } from "@/lib/alerts/owners";
import { todayIST } from "@/lib/dates";
import { bookingUrl } from "@/lib/email/booking-link";
import { GUEST_TEMPLATES, renderGuestEmail, sampleStay, templatesFor, type EmailHost, type GuestTemplateKey } from "@/lib/email/guest";
import { getEmailSender, type EmailSender } from "@/lib/email/send";
import { hostFrom, hostSelect, joinPlace, stayFrom, stayPropertySelect } from "@/lib/email/stay";

/** Guest emails leave from Occupi's own mailbox, so each business gets a ceiling. */
export const DAILY_GUEST_EMAIL_LIMIT = 50;
const SENT_ACTION = "GUEST_EMAIL_SENT";

async function business() {
  const membership = await currentMembership();
  if (!membership) throw new Error("No business is selected for this request.");
  const org = await db.organization.findUniqueOrThrow({ where: { id: membership.organizationId }, select: hostSelect });
  return { organizationId: membership.organizationId, host: hostFrom(org) };
}

async function bookingForEmail(reservationId: string) {
  const booking = await db.reservation.findUnique({
    where: { id: reservationId },
    include: { property: { select: stayPropertySelect }, guest: { select: { id: true, name: true, email: true, phone: true } } },
  });
  if (!booking) return null;
  const { organizationId, host } = await business();
  const stay = stayFrom(booking, bookingUrl(organizationId, booking.id));
  const templates = templatesFor({ status: booking.status, showMoney: stay.showMoney, advancePaid: stay.advancePaid });
  return { booking, stay, templates, host, organizationId, sample: booking.property.isSample, to: booking.guest.email?.trim() ?? "" };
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
  const { host } = found;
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
  const { host } = found;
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

export type Confirmation = { sentTo: string } | { notSent: string };

const dates = (date: Date) => date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/**
 * What goes out by itself when a booking is confirmed: the confirmation to the guest (with a copy to
 * the host) and a "booking confirmed" note to the owners. Nothing goes out for test data or a stay that
 * is over, and a guest is never sent the confirmation twice from here. Never throws: the booking stands
 * whatever happens to the email.
 */
export async function sendConfirmation(reservationId: string, user: { id: string; name: string }, sender?: EmailSender): Promise<Confirmation> {
  try {
    const found = await bookingForEmail(reservationId);
    if (!found || found.booking.status !== "CONFIRMED") return { notSent: "The booking is not confirmed." };
    if (found.sample || found.to.endsWith("@example.com")) return { notSent: "This is test data, so nothing is sent." };
    const { booking, stay } = found;
    if (booking.checkOut < todayIST(new Date())) return { notSent: "The stay is over, so nothing is sent." };
    if (await db.message.count({ where: { reservationId, templateKey: "BOOKING_CONFIRMED", status: "SENT" } })) {
      return { notSent: "The guest already has this confirmation." };
    }

    const sent = found.to ? await sendGuestEmail({ reservationId, template: "BOOKING_CONFIRMED", user }, sender) : null;

    const guests = `${booking.adults} ${booking.adults === 1 ? "adult" : "adults"}${booking.children ? `, ${booking.children} ${booking.children === 1 ? "child" : "children"}` : ""}`;
    await alertOwners(
      found.organizationId,
      `Booking confirmed · ${booking.code} · ${stay.propertyName}`,
      [
        `${booking.guest.name} booked ${stay.propertyName}.`,
        "",
        `Booking: ${booking.code}`,
        `Dates: ${dates(booking.checkIn)} to ${dates(booking.checkOut)} (${booking.nights} ${booking.nights === 1 ? "night" : "nights"})`,
        `Guests: ${guests}`,
        ...(stay.total > 0 ? [`Total: ₹${Math.round(stay.total).toLocaleString("en-IN")}`] : []),
        `Guest: ${booking.guest.name}`,
        `Email: ${booking.guest.email || "-"}`,
        `Phone: ${booking.guest.phone || "-"}`,
      ].join("\n"),
      sender,
      { path: `/admin/reservations?id=${booking.id}` },
    );

    if (!sent) return { notSent: "This booking has no guest email." };
    return sent.ok ? { sentTo: sent.to } : { notSent: sent.error };
  } catch (error) {
    console.error("[guest-email] confirmation failed", error instanceof Error ? error.message : "unknown error");
    return { notSent: "The confirmation email could not be sent. Send it from the booking's Messages tab." };
  }
}

/** Every template as this business's guests would see it, filled with a made-up stay. */
export async function templatePreviews() {
  const { host } = await business();
  const property = await db.property.findFirst({ select: stayPropertySelect, orderBy: [{ isSample: "asc" }, { createdAt: "asc" }] });
  const stay = {
    ...sampleStay(
      property
        ? { name: property.name, place: joinPlace([property.locationArea, property.city]), address: joinPlace([property.addressLine, property.city, property.state]), checkInFrom: property.checkInFrom ?? "", checkOutBy: property.checkOutBy ?? "" }
        : {},
    ),
    viewUrl: host.siteUrl,
  };
  return {
    hasReplyAddress: Boolean(host.email),
    templates: (Object.keys(GUEST_TEMPLATES) as GuestTemplateKey[]).map((key) => {
      const email = renderGuestEmail(key, stay, host);
      return { key, label: GUEST_TEMPLATES[key], subject: email.subject, html: email.html };
    }),
  };
}
