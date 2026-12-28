import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { createProperty, setPropertyStatus } from "@/lib/property/properties";
import { apiRequest, cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { DELETE as blocksDELETE, POST as blocksPOST } from "../blocks/route";
import { GET as listGET, POST as createPOST } from "./route";
import { GET as oneGET, PATCH as onePATCH } from "./[id]/route";

let a: TestOrg;
let b: TestOrg;
let propertyId: string;
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const booking = (checkIn: string, checkOut: string, extra = {}) => ({
  propertyId, checkIn, checkOut, adults: 2, guest: { name: "Asha", email: "asha@example.com" }, ...extra,
});

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
  const p = await createProperty(a.actor("OWNER"), { name: "Booking Villa", city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 10_000 });
  if (!p.ok) throw new Error("setup");
  propertyId = p.property.id;
  await setPropertyStatus(a.actor("OWNER"), propertyId, "ACTIVE");
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

const post = async (org: TestOrg, role: "OWNER" | "STAFF" | "OWNER_PORTAL", body: unknown) =>
  createPOST(await apiRequest(org, org.actor(role), "/api/reservations", { method: "POST", body }));

describe("reservation routes", () => {
  it("books a stay (201), reads it, confirms it and cancels it", async () => {
    const res = await post(a, "STAFF", booking("2027-01-10", "2027-01-12"));
    expect(res.status).toBe(201);
    const { reservation } = await res.json();
    expect(reservation.status).toBe("PENDING");

    expect((await oneGET(await apiRequest(a, a.actor("OWNER_PORTAL"), `/api/reservations/${reservation.id}`), ctx(reservation.id))).status).toBe(200);
    const confirmed = await onePATCH(await apiRequest(a, a.actor("STAFF"), `/api/reservations/${reservation.id}`, { method: "PATCH", body: { action: "confirm" } }), ctx(reservation.id));
    expect((await confirmed.json()).reservation.status).toBe("CONFIRMED");
    const cancelled = await onePATCH(await apiRequest(a, a.actor("STAFF"), `/api/reservations/${reservation.id}`, { method: "PATCH", body: { action: "cancel" } }), ctx(reservation.id));
    expect((await cancelled.json()).cancelled).toBe(true);
  });

  it("returns 409 on overlapping dates, 400 on bad dates, 403 for a read-only role", async () => {
    expect((await post(a, "OWNER", booking("2027-02-10", "2027-02-13"))).status).toBe(201);
    expect((await post(a, "OWNER", booking("2027-02-12", "2027-02-14", { guest: { name: "Other" } }))).status).toBe(409);
    expect((await post(a, "OWNER", booking("2027-03-05", "2027-03-05"))).status).toBe(400);
    expect((await post(a, "OWNER", booking("not-a-date", "2027-03-06"))).status).toBe(400);
    expect((await post(a, "OWNER_PORTAL", booking("2027-04-01", "2027-04-02"))).status).toBe(403);
  });

  it("moves a booking to new dates through PATCH", async () => {
    const created = await (await post(a, "OWNER", booking("2027-05-10", "2027-05-12"))).json();
    const id = created.reservation.id;
    const moved = await onePATCH(await apiRequest(a, a.actor("OWNER"), `/api/reservations/${id}`, { method: "PATCH", body: { checkIn: "2027-05-11", checkOut: "2027-05-14" } }), ctx(id));
    expect(moved.status).toBe(200);
    expect((await moved.json()).reservation.nights).toBe(3);
  });

  it("returns 404 for another organization's reservation and lists only its own", async () => {
    const bp = await createProperty(b.actor("OWNER"), { name: "B Villa", city: "Pune", state: "MH", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1, basePrice: 5000 });
    if (!bp.ok) throw new Error("setup");
    await setPropertyStatus(b.actor("OWNER"), bp.property.id, "ACTIVE");
    const theirs = await (await post(b, "OWNER", { ...booking("2027-06-01", "2027-06-03"), propertyId: bp.property.id })).json();
    const id = theirs.reservation.id;
    expect((await oneGET(await apiRequest(a, a.actor("OWNER"), `/api/reservations/${id}`), ctx(id))).status).toBe(404);
    const list = await (await listGET(await apiRequest(a, a.actor("OWNER"), "/api/reservations"))).json();
    expect(list.reservations.some((r: { id: string }) => r.id === id)).toBe(false);
  });

  it("blocks dates, refuses a booking on them, and unblocks", async () => {
    const block = await blocksPOST(await apiRequest(a, a.actor("STAFF"), "/api/blocks", { method: "POST", body: { propertyId, from: "2027-07-01", to: "2027-07-04", reason: "Repairs" } }));
    expect(block.status).toBe(201);
    expect((await block.json()).nights).toBe(3);
    expect((await post(a, "OWNER", booking("2027-07-02", "2027-07-03"))).status).toBe(409);
    const again = await blocksPOST(await apiRequest(a, a.actor("STAFF"), "/api/blocks", { method: "POST", body: { propertyId, from: "2027-07-03", to: "2027-07-05", reason: "x" } }));
    expect(again.status).toBe(409);
    const gone = await blocksDELETE(await apiRequest(a, a.actor("STAFF"), "/api/blocks", { method: "DELETE", body: { propertyId, from: "2027-07-01", to: "2027-07-04" } }));
    expect((await gone.json()).removed).toBe(3);
    expect((await post(a, "OWNER", booking("2027-07-02", "2027-07-03"))).status).toBe(201);
    const denied = await blocksPOST(await apiRequest(a, a.actor("OWNER_PORTAL"), "/api/blocks", { method: "POST", body: { propertyId, from: "2027-08-01", to: "2027-08-02", reason: "x" } }));
    expect(denied.status).toBe(403);
  });
});
