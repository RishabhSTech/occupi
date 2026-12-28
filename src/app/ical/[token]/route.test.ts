import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createReservation } from "@/lib/booking/reservations";
import { parseISODate as d } from "@/lib/dates";
import { adminDb, db } from "@/lib/db/client";
import { createOrRotateExportToken, revokeExportToken } from "@/lib/ical/export";
import { createProperty, setPropertyStatus } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { GET } from "./route";

let a: TestOrg;
let unitId: string;
const call = (token: string) =>
  GET(new NextRequest(`http://localhost:3000/ical/${token}`), { params: Promise.resolve({ token }) });

beforeAll(async () => {
  a = await makeOrg();
  const res = await createProperty(a.actor("OWNER"), { city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 10_000, name: "Route Home" });
  if (!res.ok) throw new Error("setup");
  await setPropertyStatus(a.actor("OWNER"), res.property.id, "ACTIVE");
  unitId = (await adminDb.unit.findFirstOrThrow({ where: { propertyId: res.property.id } })).id;
  await createReservation(a.actor("OWNER"), { propertyId: res.property.id, checkIn: d("2027-03-01"), checkOut: d("2027-03-03"), adults: 2, guest: { name: "X" } });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("GET /ical/[token]", () => {
  it("serves a calendar with the right headers, with or without .ics", async () => {
    const { token } = await createOrRotateExportToken(a.actor("OWNER"), unitId, "AIRBNB");
    for (const t of [token, `${token}.ics`]) {
      const res = await call(t);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
      expect(res.headers.get("cache-control")).toBe("public, max-age=300");
      expect(await res.text()).toContain("BEGIN:VCALENDAR");
    }
  });

  it("answers identically for unknown, rotated and revoked tokens", async () => {
    const t1 = await createOrRotateExportToken(a.actor("OWNER"), unitId, "AGODA");
    const t2 = await createOrRotateExportToken(a.actor("OWNER"), unitId, "AGODA");
    const unknown = await call("x".repeat(43));
    const rotated = await call(t1.token);
    await revokeExportToken(a.actor("OWNER"), unitId, "AGODA");
    const revoked = await call(t2.token);
    const bodies = await Promise.all([unknown, rotated, revoked].map((r) => r.text()));
    for (const res of [unknown, rotated, revoked]) expect(res.status).toBe(404);
    expect(new Set(bodies).size).toBe(1);
  });

  it("limits a token to 60 requests a minute", async () => {
    const { token } = await createOrRotateExportToken(a.actor("OWNER"), unitId, "BOOKING_COM");
    let last = 200;
    for (let i = 0; i < 61; i++) last = (await call(token)).status;
    expect(last).toBe(429);
  });
});
