/** A host emailing a guest: what is allowed, what goes out, and what is recorded, on a real database. */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import { adminDb, db } from "@/lib/db/client";
import { capturingSender } from "@/lib/email/capture";
import { loadTestData } from "@/lib/onboarding/test-data";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";

const request = { headers: new Headers(), token: "" };

vi.mock("next/headers", () => ({
  headers: async () => request.headers,
  cookies: async () => ({
    get: (name: string) => (name === SESSION_COOKIE && request.token ? { name, value: request.token } : undefined),
  }),
}));

let a: TestOrg;
let b: TestOrg;
let booking: { id: string; propertyId: string; guestId: string };
const user = { id: "test", name: "Owner" };

async function signIn(org: TestOrg) {
  request.headers = new Headers({ "x-org-slug": org.slug });
  request.token = await createSession({ userId: org.actor("OWNER").userId });
}

beforeAll(async () => {
  a = await makeOrg(["OWNER"]);
  b = await makeOrg(["OWNER"]);
  await loadTestData(a.actor("OWNER"));
  booking = await adminDb.reservation.findFirstOrThrow({
    where: { organizationId: a.organizationId, status: "CONFIRMED" },
    select: { id: true, propertyId: true, guestId: true },
  });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("guest email", () => {
  it("sends nothing for test data", async () => {
    await signIn(a);
    const { sendGuestEmail } = await import("@/bo/lib/notifications/guest-email");
    const sender = capturingSender();
    expect(await sendGuestEmail({ reservationId: booking.id, template: "BOOKING_CONFIRMED", user }, sender)).toMatchObject({ ok: false, status: 409 });
    expect(sender.sent).toHaveLength(0);
  });

  it("sends to the booking's guest under the host's name, and records it", async () => {
    await adminDb.property.update({ where: { id: booking.propertyId }, data: { isSample: false } });
    await adminDb.guest.update({ where: { id: booking.guestId }, data: { email: "guest@guests.test" } });
    await adminDb.organization.update({ where: { id: a.organizationId }, data: { contactEmail: "" } });
    await signIn(a);
    const { previewGuestEmail, sendGuestEmail } = await import("@/bo/lib/notifications/guest-email");
    const sender = capturingSender();

    // without a reply address the guest's answer would go nowhere
    expect(await sendGuestEmail({ reservationId: booking.id, template: "BOOKING_CONFIRMED", user }, sender)).toMatchObject({ ok: false, status: 409 });

    await adminDb.organization.update({ where: { id: a.organizationId }, data: { contactEmail: "host@hosts.test" } });
    await signIn(a);
    expect(await previewGuestEmail(booking.id)).toMatchObject({ to: "guest@guests.test", template: "BOOKING_CONFIRMED", blocked: null });
    // an email that would be untrue for this booking is refused
    expect(await sendGuestEmail({ reservationId: booking.id, template: "BOOKING_CANCELLED", user }, sender)).toMatchObject({ ok: false, status: 409 });

    expect(await sendGuestEmail({ reservationId: booking.id, template: "BOOKING_CONFIRMED", user }, sender)).toMatchObject({ ok: true, to: "guest@guests.test" });
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0].to).toBe("guest@guests.test");
    expect(sender.extras[0]).toMatchObject({ replyTo: "host@hosts.test", bcc: "host@hosts.test" });
    expect(sender.extras[0].html).toContain("<!doctype html>");
    const saved = await adminDb.message.findFirstOrThrow({ where: { reservationId: booking.id, templateKey: "BOOKING_CONFIRMED" } });
    expect(saved.status).toBe("SENT");
    expect(saved.organizationId).toBe(a.organizationId);
  });

  it("sends the confirmation by itself once, and tells the owner", async () => {
    await signIn(a);
    const { sendConfirmation } = await import("@/bo/lib/notifications/guest-email");
    const sender = capturingSender();
    await adminDb.reservation.update({ where: { id: booking.id }, data: { checkIn: new Date("2099-01-10"), checkOut: new Date("2099-01-12") } });
    // the booking above already had its confirmation, so nothing goes out again
    expect(await sendConfirmation(booking.id, user, sender)).toEqual({ notSent: "The guest already has this confirmation." });
    await adminDb.message.deleteMany({ where: { reservationId: booking.id } });

    expect(await sendConfirmation(booking.id, user, sender)).toEqual({ sentTo: "guest@guests.test" });
    expect(sender.sent).toHaveLength(2);
    expect(sender.sent[0].to).toBe("guest@guests.test");
    expect(sender.extras[0].html).toContain("/b/");
    expect(sender.sent[1].to).toMatch(/^owner-/);
    expect(sender.sent[1].subject).toContain("Booking confirmed");
    expect(sender.sent[1].text).toContain("guest@guests.test");
  });

  it("sends nothing by itself for a stay that is over", async () => {
    await adminDb.message.deleteMany({ where: { reservationId: booking.id } });
    await adminDb.reservation.update({ where: { id: booking.id }, data: { checkIn: new Date("2020-01-10"), checkOut: new Date("2020-01-12") } });
    await signIn(a);
    const { sendConfirmation } = await import("@/bo/lib/notifications/guest-email");
    const sender = capturingSender();
    expect(await sendConfirmation(booking.id, user, sender)).toEqual({ notSent: "The stay is over, so nothing is sent." });
    expect(sender.sent).toHaveLength(0);
  });

  it("cannot reach another business's booking", async () => {
    await signIn(b);
    const { previewGuestEmail, sendGuestEmail } = await import("@/bo/lib/notifications/guest-email");
    const sender = capturingSender();
    expect(await previewGuestEmail(booking.id)).toBeNull();
    expect(await sendGuestEmail({ reservationId: booking.id, template: "BOOKING_CONFIRMED", user }, sender)).toMatchObject({ ok: false, status: 404 });
    expect(sender.sent).toHaveLength(0);
  });
});
