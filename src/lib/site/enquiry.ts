import "server-only";
import { alertOwners } from "@/lib/alerts/owners";
import { assertCan, NotFoundError, type Actor } from "@/lib/auth/permissions";
import { differenceInNights, MAX_STAY_NIGHTS, parseStrictISODate, toISODate, todayIST } from "@/lib/dates";
import { lockedPropertyIds } from "@/lib/billing/limits";
import { withTenant } from "@/lib/db/tenant";
import type { EmailSender } from "@/lib/email/send";

export type EnquiryResult = { ok: true } | { ok: false; reason: "NOT_FOUND" | "INVALID" | "RATE_LIMITED" | "DUPLICATE" };

const DAY = 86_400_000;
const PHONE = /^[0-9+\- ]{7,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const oneLine = (v: unknown) => String(v ?? "").replace(/[\r\n\t\u0000-\u001f\u2028\u2029]+/g, " ").trim();

export async function submitEnquiry(
  organizationId: string,
  raw: Record<string, unknown>,
  deps: { sender?: EmailSender; now?: Date } = {},
): Promise<EnquiryResult> {
  if (String(raw.website ?? "").trim() !== "") return { ok: true }; // honeypot: say nothing, store nothing
  const now = deps.now ?? new Date();
  const name = oneLine(raw.name);
  // Brackets and dots are how some phones autofill a number.
  const phone = oneLine(raw.phone).replace(/[().]/g, "").replace(/ {2,}/g, " ").trim();
  const email = oneLine(raw.email);
  const message = String(raw.message ?? "").replace(/\u0000/g, "").trim();
  const checkIn = parseStrictISODate(raw.checkIn);
  const checkOut = parseStrictISODate(raw.checkOut);
  const guests = raw.guests;
  if (name.length < 1 || name.length > 80 || !PHONE.test(phone) || phone.replace(/\D/g, "").length < 7 || (email && (email.length > 120 || !EMAIL.test(email))) || message.length > 1000) return { ok: false, reason: "INVALID" };
  if (!checkIn || !checkOut || checkOut <= checkIn || checkIn < todayIST(now) || differenceInNights(checkIn, checkOut) > MAX_STAY_NIGHTS) return { ok: false, reason: "INVALID" };
  if (typeof guests !== "number" || !Number.isInteger(guests) || guests < 1) return { ok: false, reason: "INVALID" };

  const outcome = await withTenant({ organizationId }, async (tx): Promise<EnquiryResult | { stored: { propertyName: string } }> => {
    const property = await tx.property.findFirst({
      where: { slug: String(raw.propertySlug ?? ""), status: "ACTIVE", isSample: false },
      select: { id: true, name: true, maxGuests: true },
    });
    if (!property || (await lockedPropertyIds(tx, organizationId)).has(property.id)) return { ok: false, reason: "NOT_FOUND" };
    if (guests > property.maxGuests) return { ok: false, reason: "INVALID" };
    const hourAgo = new Date(now.getTime() - 3_600_000);
    const dayAgo = new Date(now.getTime() - DAY);
    if ((await tx.enquiry.count({ where: { createdAt: { gte: hourAgo } } })) >= 20) return { ok: false, reason: "RATE_LIMITED" };
    const dup = await tx.enquiry.count({ where: { propertyId: property.id, guestPhone: phone, checkIn, checkOut, createdAt: { gte: dayAgo } } });
    if (dup > 0) return { ok: false, reason: "DUPLICATE" };
    if ((await tx.enquiry.count({ where: { guestPhone: phone, createdAt: { gte: dayAgo } } })) >= 5) return { ok: false, reason: "RATE_LIMITED" };
    await tx.enquiry.create({
      data: { organizationId, propertyId: property.id, guestName: name, guestPhone: phone, guestEmail: email, checkIn, checkOut, guests, message, createdAt: now },
    });
    return { stored: { propertyName: property.name } };
  });
  if (!("stored" in outcome)) return outcome;

  const body = [
    `${name} asked about ${outcome.stored.propertyName}.`,
    `Dates: ${toISODate(checkIn)} to ${toISODate(checkOut)} (${differenceInNights(checkIn, checkOut)} nights), ${guests} guest(s).`,
    `Phone: ${phone}`,
    email ? `Email: ${email}` : "",
    message ? `Message: ${message}` : "",
    "",
    "Nothing is held on your calendar. Reply to the guest, and create the booking in Occupi if you accept.",
  ].filter((l, i, all) => l !== "" || all[i - 1] !== "").join("\n");
  await alertOwners(organizationId, `New enquiry: ${oneLine(outcome.stored.propertyName)}`, body, deps.sender, { path: "/admin/messages" });
  return { ok: true };
}

export async function listEnquiries(actor: Actor, opts: { status?: "NEW" | "HANDLED" } = {}) {
  assertCan(actor, "reservation:write");
  return withTenant(actor, async (tx) => {
    const rows = await tx.enquiry.findMany({
      where: opts.status ? { status: opts.status } : {},
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { property: { select: { name: true } } },
    });
    return rows.map((r) => ({
      id: r.id, propertyId: r.propertyId, propertyName: r.property.name, guestName: r.guestName, guestPhone: r.guestPhone, guestEmail: r.guestEmail,
      checkIn: toISODate(r.checkIn), checkOut: toISODate(r.checkOut), guests: r.guests, message: r.message, status: r.status, createdAt: r.createdAt,
    }));
  });
}

export async function markEnquiryHandled(actor: Actor, id: string): Promise<void> {
  assertCan(actor, "reservation:write");
  await withTenant(actor, async (tx) => {
    const found = await tx.enquiry.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundError("Enquiry");
    await tx.enquiry.update({ where: { id }, data: { status: "HANDLED" } });
  });
}
