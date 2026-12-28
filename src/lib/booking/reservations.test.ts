import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { parseISODate as d } from "@/lib/dates";
import { ForbiddenError, NotFoundError } from "@/lib/auth/permissions";
import { addUnit, createProperty, setPropertyStatus } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import {
  cancelReservation,
  confirmReservation,
  createReservation,
  GuestConflictError,
  InventoryConflictError,
  listReservations,
  getReservation,
  updateReservationDates,
} from "./reservations";

let a: TestOrg;
let b: TestOrg;
const base = { city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 10_000 };
const owner = () => a.actor("OWNER");
const guest = (n = "Asha") => ({ name: n });

async function newProperty(org: TestOrg, name: string, active = true) {
  const res = await createProperty(org.actor("OWNER"), { ...base, name });
  if (!res.ok) throw new Error("setup");
  if (active) await setPropertyStatus(org.actor("OWNER"), res.property.id, "ACTIVE");
  return res.property.id;
}
const stay = (propertyId: string, checkIn: string, checkOut: string, extra = {}) => ({
  propertyId, checkIn: d(checkIn), checkOut: d(checkOut), adults: 2, guest: guest(), ...extra,
});
const nightCount = (reservationId: string) => adminDb.inventoryNight.count({ where: { reservationId } });

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg();
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("createReservation", () => {
  it("books every night and prices the stay", async () => {
    const p = await newProperty(a, "Price Home");
    const r = await createReservation(owner(), stay(p, "2027-01-10", "2027-01-13"));
    expect(r.status).toBe("PENDING");
    expect(r.nights).toBe(3);
    expect(Number(r.subtotal)).toBe(30_000);
    expect(Number(r.total)).toBe(33_600);
    expect(r.code).toMatch(/^OC-\d{4}[0-9A-Z]{6}$/);
    expect(await nightCount(r.id)).toBe(3);
  });

  it("rejects a stay that does not end after it starts", async () => {
    const p = await newProperty(a, "Range Home");
    await expect(createReservation(owner(), stay(p, "2027-02-05", "2027-02-05"))).rejects.toThrow("Check-out must be after check-in");
    await expect(createReservation(owner(), stay(p, "2027-02-06", "2027-02-05"))).rejects.toThrow("Check-out must be after check-in");
  });

  it("rejects an absurdly long stay instead of writing millions of nights", async () => {
    const p = await newProperty(a, "Long Home");
    await expect(createReservation(owner(), stay(p, "2027-01-01", "9999-12-31"))).rejects.toThrow("at most 365 nights");
    expect(await adminDb.inventoryNight.count({ where: { unit: { propertyId: p } } })).toBe(0);
  });

  it("books a stay across a leap day as three nights", async () => {
    const p = await newProperty(a, "Leap Home");
    const r = await createReservation(owner(), stay(p, "2028-02-28", "2028-03-02"));
    expect(r.nights).toBe(3);
    expect(await adminDb.inventoryNight.count({ where: { reservationId: r.id, date: d("2028-02-29") } })).toBe(1);
  });

  it("lets exactly one of two overlapping concurrent bookings win", async () => {
    const p = await newProperty(a, "Race Home");
    const results = await Promise.allSettled([
      createReservation(owner(), stay(p, "2027-03-10", "2027-03-13", { guest: guest("One") })),
      createReservation(owner(), stay(p, "2027-03-12", "2027-03-15", { guest: guest("Two") })),
    ]);
    const ok = results.filter((r) => r.status === "fulfilled");
    const bad = results.filter((r) => r.status === "rejected");
    expect(ok).toHaveLength(1);
    expect(bad).toHaveLength(1);
    expect((bad[0] as PromiseRejectedResult).reason).toBeInstanceOf(InventoryConflictError);
  });

  it("allows back-to-back stays that only touch at the check-out day", async () => {
    const p = await newProperty(a, "Touch Home");
    const first = await createReservation(owner(), stay(p, "2027-04-10", "2027-04-12"));
    const second = await createReservation(owner(), stay(p, "2027-04-12", "2027-04-14", { guest: guest("Next") }));
    expect(first.id).not.toBe(second.id);
  });

  it("puts an overlapping stay on the second unit of a two-unit property", async () => {
    const p = await newProperty(a, "Twin Home");
    await addUnit(owner(), p, { name: "Annexe", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1 });
    const one = await createReservation(owner(), stay(p, "2027-05-10", "2027-05-12"));
    const two = await createReservation(owner(), stay(p, "2027-05-10", "2027-05-12", { guest: guest("B") }));
    expect(two.unitId).not.toBe(one.unitId);
    await expect(createReservation(owner(), stay(p, "2027-05-11", "2027-05-13", { guest: guest("C") }))).rejects.toThrow(InventoryConflictError);
  });

  it("refuses draft or archived properties, no units, and a unit of another property", async () => {
    const draft = await newProperty(a, "Draft Home", false);
    await expect(createReservation(owner(), stay(draft, "2027-06-01", "2027-06-03"))).rejects.toThrow("not open for bookings");
    const archived = await newProperty(a, "Archived Home");
    await setPropertyStatus(owner(), archived, "ARCHIVED");
    await expect(createReservation(owner(), stay(archived, "2027-06-01", "2027-06-03"))).rejects.toThrow("not open for bookings");
    const empty = await newProperty(a, "Empty Home");
    await adminDb.unit.deleteMany({ where: { propertyId: empty } });
    await expect(createReservation(owner(), stay(empty, "2027-06-01", "2027-06-03"))).rejects.toThrow("no bookable unit");
    const p1 = await newProperty(a, "Unit Owner Home");
    const p2 = await newProperty(a, "Other Home");
    const otherUnit = await adminDb.unit.findFirstOrThrow({ where: { propertyId: p2 } });
    await expect(createReservation(owner(), stay(p1, "2027-06-01", "2027-06-03", { unitId: otherUnit.id }))).rejects.toThrow("does not belong");
  });

  it("treats another organization's property as missing and refuses read-only roles", async () => {
    const theirs = await newProperty(b, "Theirs");
    await expect(createReservation(owner(), stay(theirs, "2027-07-01", "2027-07-03"))).rejects.toThrow(NotFoundError);
    const mine = await newProperty(a, "Mine");
    await expect(createReservation(a.actor("OWNER_PORTAL"), stay(mine, "2027-07-01", "2027-07-03"))).rejects.toThrow(ForbiddenError);
  });

  it("reuses a guest by email and rejects an email and phone of two different guests", async () => {
    const p = await newProperty(a, "Guest Home");
    const r1 = await createReservation(owner(), stay(p, "2027-08-01", "2027-08-02", { guest: { name: "Ravi", email: "Ravi@Example.com", phone: "+919800000001" } }));
    const r2 = await createReservation(owner(), stay(p, "2027-08-03", "2027-08-04", { guest: { name: "Ravi K", email: "ravi@example.com" } }));
    expect(r2.guestId).toBe(r1.guestId);
    await createReservation(owner(), stay(p, "2027-08-05", "2027-08-06", { guest: { name: "Meera", email: "meera@example.com", phone: "+919800000002" } }));
    await expect(
      createReservation(owner(), stay(p, "2027-08-07", "2027-08-08", { guest: { name: "Mix", email: "ravi@example.com", phone: "+919800000002" } })),
    ).rejects.toThrow(GuestConflictError);
  });

  it("is idempotent for the same OTA booking id, even when raced", async () => {
    const p = await newProperty(a, "Idem Home");
    const input = stay(p, "2027-09-01", "2027-09-03", { source: "AIRBNB", externalReservationId: "HMABC123" });
    const [x, y] = await Promise.all([createReservation(owner(), input), createReservation(owner(), input)]);
    expect(x.id).toBe(y.id);
    const again = await createReservation(owner(), input);
    expect(again.id).toBe(x.id);
    expect(await adminDb.reservation.count({ where: { propertyId: p } })).toBe(1);
  });

  it("keeps custom financials from an OTA email instead of quoting", async () => {
    const p = await newProperty(a, "Fin Home");
    const r = await createReservation(owner(), stay(p, "2027-10-01", "2027-10-03", {
      source: "BOOKING_COM", status: "CONFIRMED",
      financials: { grossRevenue: 15_000, platformFee: 2_250, hostTax: 0, otherCharges: 0 },
    }));
    expect(r.status).toBe("CONFIRMED");
    expect(Number(r.total)).toBe(15_000);
    expect(Number(r.platformFee)).toBe(2_250);
    expect(r.hasCustomFinancials).toBe(true);
  });
});

describe("confirm, cancel and change", () => {
  it("confirms a pending reservation and is idempotent", async () => {
    const p = await newProperty(a, "Confirm Home");
    const r = await createReservation(owner(), stay(p, "2027-11-01", "2027-11-03"));
    expect((await confirmReservation(a.actor("STAFF"), r.id)).status).toBe("CONFIRMED");
    expect((await confirmReservation(a.actor("STAFF"), r.id)).status).toBe("CONFIRMED");
  });

  it("cancelling frees the nights, a second cancel changes nothing, and the dates can be rebooked", async () => {
    const p = await newProperty(a, "Cancel Home");
    const r = await createReservation(owner(), stay(p, "2027-12-01", "2027-12-04"));
    expect(await cancelReservation(owner(), r.id)).toBe(true);
    expect(await nightCount(r.id)).toBe(0);
    expect(await cancelReservation(owner(), r.id)).toBe(false);
    const again = await createReservation(owner(), stay(p, "2027-12-01", "2027-12-04", { guest: guest("New") }));
    expect(again.id).not.toBe(r.id);
  });

  it("will not cancel a completed stay or touch its nights", async () => {
    const p = await newProperty(a, "Done Home");
    const r = await createReservation(owner(), stay(p, "2028-01-10", "2028-01-12"));
    await adminDb.reservation.update({ where: { id: r.id }, data: { status: "COMPLETED" } });
    await expect(cancelReservation(owner(), r.id)).rejects.toThrow("cannot be cancelled");
    expect(await nightCount(r.id)).toBe(2);
  });

  it("changes dates, and keeps the original nights when the new dates conflict", async () => {
    const p = await newProperty(a, "Change Home");
    const mine = await createReservation(owner(), stay(p, "2028-03-10", "2028-03-12"));
    await createReservation(owner(), stay(p, "2028-03-14", "2028-03-16", { guest: guest("Other") }));
    const moved = await updateReservationDates(owner(), mine.id, d("2028-03-11"), d("2028-03-14"));
    expect(moved.nights).toBe(3);
    expect(await nightCount(mine.id)).toBe(3);
    await expect(updateReservationDates(owner(), mine.id, d("2028-03-11"), d("2028-03-15"))).rejects.toThrow(InventoryConflictError);
    expect(await nightCount(mine.id)).toBe(3);
    const after = await getReservation(owner(), mine.id);
    expect(after.checkOut.toISOString().slice(0, 10)).toBe("2028-03-14");
  });

  it("hides other organizations' reservations", async () => {
    const theirsProp = await newProperty(b, "Theirs 2");
    const theirs = await createReservation(b.actor("OWNER"), stay(theirsProp, "2028-04-01", "2028-04-03"));
    await expect(getReservation(owner(), theirs.id)).rejects.toThrow(NotFoundError);
    await expect(cancelReservation(owner(), theirs.id)).rejects.toThrow(NotFoundError);
    await expect(confirmReservation(owner(), theirs.id)).rejects.toThrow(NotFoundError);
    expect((await listReservations(owner(), {})).some((x) => x.id === theirs.id)).toBe(false);
  });

  it("lists reservations filtered by property, status and overlap", async () => {
    const p = await newProperty(a, "List Home");
    const early = await createReservation(owner(), stay(p, "2028-05-01", "2028-05-03"));
    await createReservation(owner(), stay(p, "2028-06-01", "2028-06-03", { guest: guest("L") }));
    const hits = await listReservations(owner(), { propertyId: p, from: d("2028-05-02"), to: d("2028-05-20") });
    expect(hits.map((h) => h.id)).toEqual([early.id]);
    expect(await listReservations(owner(), { propertyId: p, status: "CANCELLED" })).toEqual([]);
  });
});
