/**
 * Emails a host sends to a guest about one booking, ported from the LKHS guest emails. They carry the
 * host's own name, colour and contact details. Nothing here is sent automatically.
 * Only facts on the booking or the property go in: no promise the host has not made.
 */
import { callout, detailGrid, photo, propertyRow, renderEmail, type DetailCell } from "./layout";
import type { RenderedEmail } from "./platform";

export const GUEST_TEMPLATES = {
  BOOKING_REQUESTED: "Booking request received",
  BOOKING_CONFIRMED: "Booking confirmed",
  PAYMENT_RECEIVED: "Payment received",
  PRE_ARRIVAL: "Before arrival",
  CHECK_IN_DAY: "Check-in day",
  DURING_STAY: "During the stay",
  CHECKOUT: "Checkout reminder",
  REVIEW_REQUEST: "Feedback request",
  BOOKING_CANCELLED: "Booking cancelled",
} as const;

export type GuestTemplateKey = keyof typeof GUEST_TEMPLATES;

export const isGuestTemplate = (value: unknown): value is GuestTemplateKey =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(GUEST_TEMPLATES, value);

export type EmailHost = { name: string; color: string; phone: string; whatsapp: string; email: string; siteUrl: string };

export type EmailStay = {
  guestName: string;
  propertyName: string;
  /** Area and city. */
  place: string;
  address: string;
  photoUrl: string;
  checkIn: Date;
  checkOut: Date;
  nights: number;
  adults: number;
  children: number;
  code: string;
  /** False for Airbnb and other booking sites: the guest paid them, so no amounts are shown. */
  showMoney: boolean;
  total: number;
  advancePaid: number;
  checkInFrom: string;
  checkOutBy: string;
  /** The guest's own page for this booking. Empty for none. */
  viewUrl: string;
};

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const money = (value: number) => inr.format(Math.round(value));
/** Stay dates are stored as UTC midnight, so they are read in UTC. */
const day = (date: Date) => date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Status = "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";

/** The templates that tell the truth about a booking in this state, most likely first. */
export function templatesFor(booking: { status: Status; showMoney: boolean; advancePaid: number }): GuestTemplateKey[] {
  const paid: GuestTemplateKey[] = booking.showMoney && booking.advancePaid > 0 ? ["PAYMENT_RECEIVED"] : [];
  switch (booking.status) {
    case "PENDING":
      return ["BOOKING_REQUESTED", ...paid];
    case "CONFIRMED":
      return ["BOOKING_CONFIRMED", ...paid, "PRE_ARRIVAL", "CHECK_IN_DAY", "DURING_STAY", "CHECKOUT", "REVIEW_REQUEST"];
    case "COMPLETED":
      return ["REVIEW_REQUEST", ...paid];
    case "CANCELLED":
      return ["BOOKING_CANCELLED"];
    default:
      return [];
  }
}

type Parts = {
  subject: string;
  icon: string;
  headline: string;
  subhead: string;
  cells: DetailCell[];
  note?: string;
  button?: { label: string; url: string };
  photo?: boolean;
  property?: boolean;
};

function parts(key: GuestTemplateKey, s: EmailStay, host: EmailHost): Parts {
  const first = s.guestName.trim().split(/\s+/)[0] || "there";
  const from = s.checkInFrom ? `From ${s.checkInFrom}` : day(s.checkIn);
  const dates: DetailCell = { label: "Dates", value: `${day(s.checkIn)} to ${day(s.checkOut)}`, sub: count(s.nights, "night", "nights") };
  const guests: DetailCell = { label: "Guests", value: `${count(s.adults, "adult", "adults")}${s.children ? `, ${count(s.children, "child", "children")}` : ""}` };
  const arrive: DetailCell = { label: "Check-in", value: from, sub: s.checkInFrom ? day(s.checkIn) : undefined };
  const address: DetailCell[] = s.address ? [{ label: "Address", value: s.address }] : [];
  const balance = Math.max(0, s.total - s.advancePaid);
  const total: DetailCell[] = s.showMoney && s.total > 0
    ? [{ label: "Total", value: money(s.total), sub: s.advancePaid > 0 ? (balance > 0 ? `${money(s.advancePaid)} received, ${money(balance)} to pay` : "Paid in full") : undefined }]
    : [];
  const call = host.phone || host.whatsapp;
  const view = s.viewUrl ? { label: "View my booking", url: s.viewUrl } : undefined;

  switch (key) {
    case "BOOKING_REQUESTED":
      return {
        subject: `We've received your booking request · ${s.code}`,
        icon: "&#9200;",
        headline: "We've got your request.",
        subhead: `Thanks, ${first}. We'll get in touch to confirm your stay.`,
        cells: [dates, guests, ...total, arrive],
        button: s.viewUrl ? { label: "View my request", url: s.viewUrl } : undefined,
        note: s.showMoney && s.advancePaid === 0 ? "Your booking is not confirmed yet. We'll share payment details when we confirm your dates." : "Your booking is not confirmed yet. We'll write to you when it is.",
        property: true,
      };
    case "BOOKING_CONFIRMED":
      return {
        subject: `Your stay at ${s.propertyName} is confirmed`,
        icon: "&#10003;",
        headline: "Your stay is confirmed.",
        subhead: `Thanks, ${first}. Here are the details.`,
        cells: [
          dates,
          guests,
          { label: "Booked by", value: s.guestName },
          ...total.map((cell) => ({ ...cell, label: "Payment" })),
          { label: "Check-in", value: s.checkInFrom ? `From ${s.checkInFrom} on ${day(s.checkIn)}` : day(s.checkIn), sub: s.checkOutBy ? `Checkout by ${s.checkOutBy}` : undefined },
          ...address,
        ],
        button: view,
        note: "If you need anything before then, just reply to this email.",
        photo: true,
        property: true,
      };
    case "PAYMENT_RECEIVED":
      return {
        subject: `Payment received · ${s.code}`,
        icon: "&#8377;",
        headline: "Payment received.",
        subhead: `Thanks, ${first}. We've received ${money(s.advancePaid)}.`,
        cells: [{ label: "Received", value: money(s.advancePaid) }, { label: "Still to pay", value: balance > 0 ? money(balance) : "Nothing, paid in full" }, dates, guests],
        note: "Keep this email for your records.",
        property: true,
      };
    case "PRE_ARRIVAL":
      return {
        subject: `Getting ready for your stay at ${s.propertyName}`,
        icon: "&#128273;",
        headline: "Your stay is coming up.",
        subhead: `Hi ${first}, here's what you need before you travel.`,
        cells: [arrive, dates, ...address],
        button: view,
        note: "Arriving early or late? Reply and tell us roughly when.",
        property: true,
      };
    case "CHECK_IN_DAY":
      return {
        subject: `Your check-in at ${s.propertyName}`,
        icon: "&#127968;",
        headline: "Ready for your arrival.",
        subhead: `Welcome, ${first}. We're expecting you on ${day(s.checkIn)}.`,
        cells: [arrive, ...address],
        button: view,
        note: call ? `Call or message us on ${call} if you need help finding the place.` : "Reply to this email if you need help finding the place.",
        property: true,
      };
    case "DURING_STAY":
      return {
        subject: `Settling in at ${s.propertyName}?`,
        icon: "&#9749;",
        headline: "Settling in?",
        subhead: `Hi ${first}, we hope you're comfortable at ${s.propertyName}.`,
        cells: [],
        note: `Need fresh towels, a spare key or somewhere good to eat nearby? Reply here${call ? ` or call us on ${call}` : ""}.`,
      };
    case "CHECKOUT":
      return {
        subject: `Checkout reminder · ${s.propertyName}`,
        icon: "&#128188;",
        headline: "Checkout reminder.",
        subhead: `Hi ${first}, a quick note before you go.`,
        cells: [{ label: "Checkout", value: s.checkOutBy ? `By ${s.checkOutBy}` : day(s.checkOut), sub: s.checkOutBy ? day(s.checkOut) : undefined }],
        note: "Need a little longer? Ask us and we'll check what's booked after you. Safe travels.",
        property: true,
      };
    case "REVIEW_REQUEST":
      return {
        subject: `How was ${s.propertyName}?`,
        icon: "&#9733;",
        headline: `How was ${s.propertyName}?`,
        subhead: `Hi ${first}, thank you for staying with us.`,
        cells: [],
        note: "If you have two minutes, reply and tell us how it went, including anything we got wrong. We read every one.",
      };
    case "BOOKING_CANCELLED":
      return {
        subject: `Your booking ${s.code} has been cancelled`,
        icon: "&#10005;",
        headline: "Your booking has been cancelled.",
        subhead: `Hi ${first}, here's a record of what was cancelled.`,
        cells: [dates, guests],
        note: "If this wasn't you, or you have questions, just reply to this email.",
        button: host.siteUrl ? { label: "See our homes", url: host.siteUrl } : undefined,
        property: true,
      };
  }
}

export function renderGuestEmail(key: GuestTemplateKey, stay: EmailStay, host: EmailHost): RenderedEmail {
  const p = parts(key, stay, host);
  const contact = [host.phone && `Phone: ${host.phone}`, host.whatsapp && host.whatsapp !== host.phone && `WhatsApp: ${host.whatsapp}`, host.email].filter((l): l is string => Boolean(l));
  const text = [
    p.headline,
    p.subhead,
    "",
    ...(p.property ? [stay.propertyName, `Booking ID: ${stay.code}`] : []),
    ...p.cells.map((c) => `${c.label}: ${c.value}${c.sub ? ` (${c.sub})` : ""}`),
    p.note ? `\n${p.note}` : "",
    p.button ? `${p.button.label}: ${p.button.url}` : "",
    "",
    host.name,
    ...contact,
  ].filter((line, i, all) => line !== "" || all[i - 1] !== "").join("\n");

  const body = [
    p.photo ? photo(stay.photoUrl, stay.propertyName) : "",
    p.property ? propertyRow(stay.propertyName, stay.place, stay.code) : "",
    p.cells.length ? detailGrid(p.cells) : "",
    p.note ? callout(p.note) : "",
  ].join("");

  return {
    subject: p.subject.replace(/[\r\n]+/g, " "),
    text,
    html: renderEmail({
      brand: { name: host.name, color: host.color },
      icon: p.icon,
      headline: p.headline,
      subhead: p.subhead,
      body,
      button: p.button,
      footer: [host.name, ...contact],
      note: "Sent with Occupi",
    }),
  };
}

/** A stay to preview templates with, before there is a real booking to show. */
export function sampleStay(property: { name?: string; place?: string; address?: string; checkInFrom?: string; checkOutBy?: string } = {}): EmailStay {
  return {
    guestName: "Sample Guest",
    propertyName: property.name || "Your home",
    place: property.place ?? "",
    address: property.address ?? "",
    photoUrl: "",
    checkIn: new Date(Date.UTC(2027, 0, 15)),
    checkOut: new Date(Date.UTC(2027, 0, 17)),
    nights: 2,
    adults: 2,
    children: 0,
    code: "SAMPLE-1234",
    showMoney: true,
    total: 12000,
    advancePaid: 4000,
    checkInFrom: property.checkInFrom ?? "2:00 pm",
    checkOutBy: property.checkOutBy ?? "11:00 am",
    viewUrl: "",
  };
}
