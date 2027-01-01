import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createReservation } from "@/lib/booking/reservations";
import { parseISODate as d } from "@/lib/dates";
import { adminDb, db } from "@/lib/db/client";
import { bookingToken, groupToken, readBookingToken, readGroupToken } from "@/lib/email/booking-link";
import { createProperty, setPropertyStatus } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";

vi.mock("@/lib/storage/object-store", () => ({ storeConfig: async () => null, putObject: async () => {}, getObject: async () => new ArrayBuffer(0), deleteObjects: async () => {} }));

const { parseIdNumber, sniff } = await import("./ids");
const { getCheckin, readGuestId, removeGuestId, submitGuestId } = await import("./service");

let org: TestOrg;
let reservationId: string;
const NOW = new Date("2027-03-01T08:00:00Z");

beforeAll(async () => {
  process.env.ENCRYPTION_KEY ??= Buffer.alloc(32, 1).toString("base64");
  org = await makeOrg();
  const made = await createProperty(org.actor("OWNER"), { name: "Check-in Home", city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 10_000 });
  if (!made.ok) throw new Error("setup");
  await setPropertyStatus(org.actor("OWNER"), made.property.id, "ACTIVE");
  const booking = await createReservation(org.actor("OWNER"), {
    propertyId: made.property.id, checkIn: d("2027-03-10"), checkOut: d("2027-03-12"), adults: 2, source: "DIRECT", guest: { name: "Asha Rao" },
  });
  reservationId = booking.id;
  await adminDb.reservation.update({ where: { id: reservationId }, data: { status: "CONFIRMED" } });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("ID numbers", () => {
  it("keeps only the last 4 digits of an Aadhaar number", () => {
    expect(parseIdNumber("AADHAAR", "2345 6789 0123")).toEqual({ ok: true, value: "XXXX XXXX 0123" });
    expect(parseIdNumber("AADHAAR", "1234").ok).toBe(false);
  });
  it("knows a file by its first bytes, not its name", () => {
    expect(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0x00]))?.ext).toBe("jpg");
    expect(sniff(new TextEncoder().encode("<html><script>"))).toBeNull();
  });
});

describe("check-in links", () => {
  it("does not let the group link open the booker's page", () => {
    expect(readBookingToken(groupToken("org", "res"))).toBeNull();
    expect(readGroupToken(bookingToken("org", "res"))).toBeNull();
    expect(readGroupToken(groupToken("org", "res"))).toEqual({ organizationId: "org", reservationId: "res" });
  });
});

describe("web check-in", () => {
  const submit = (scope: "booker" | "group", input: { target?: string; name: string; idType: string; idNumber: string }) =>
    submitGuestId(org.organizationId, reservationId, scope, input, NOW);

  it("takes the booker's ID and one more adult's, then refuses a third", async () => {
    await submit("booker", { target: "booker", name: "Asha Rao", idType: "PASSPORT", idNumber: "k1234567" });
    await submit("group", { name: "Ravi Rao", idType: "AADHAAR", idNumber: "234567890123" });
    await expect(submit("group", { name: "Extra Person", idType: "PASSPORT", idNumber: "K7654321" })).rejects.toThrow("already given");

    const checkin = (await getCheckin(org.organizationId, reservationId, NOW))!;
    expect(checkin.guests.map((g) => [g.name, g.isPrimary, g.maskedNumber, g.done])).toEqual([
      ["Asha Rao", true, "•••• 4567", true],
      ["Ravi Rao", false, "•••• 0123", true],
    ]);
    expect((await readGuestId(org.organizationId, reservationId, checkin.guests[0]!.id))!.number).toBe("K1234567");
    const stored = await adminDb.reservationGuest.findMany({ where: { reservationId } });
    expect(JSON.stringify(stored)).not.toContain("K1234567");
  });

  it("does not let the group link change anyone", async () => {
    await expect(submit("group", { target: "booker", name: "Someone Else", idType: "PASSPORT", idNumber: "Z1234567" })).rejects.toThrow("Only the person who booked");
  });

  it("removes an added adult but keeps the booker on the booking", async () => {
    const before = (await getCheckin(org.organizationId, reservationId, NOW))!;
    for (const guest of before.guests) await removeGuestId(org.organizationId, reservationId, guest.id);
    const after = (await getCheckin(org.organizationId, reservationId, NOW))!;
    expect(after.guests).toHaveLength(1);
    expect(after.guests[0]).toMatchObject({ isPrimary: true, done: false, maskedNumber: "" });
  });

  it("closes once the stay has ended", async () => {
    const later = new Date("2027-03-20T08:00:00Z");
    expect((await getCheckin(org.organizationId, reservationId, later))!.open).toBe(false);
  });
});
