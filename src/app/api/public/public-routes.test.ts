import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { createProperty, setPropertyStatus } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { GET as availabilityGET } from "./availability/route";
import { GET as quoteGET } from "./quote/route";

let a: TestOrg;
let b: TestOrg;
const req = (path: string, slug: string | null, ip = "1.1.1.1") =>
  new NextRequest(`http://localhost:3000${path}`, { headers: { ...(slug ? { "x-org-slug": slug } : {}), "x-forwarded-for": ip } });
const future = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

beforeAll(async () => {
  a = await makeOrg(["OWNER"]);
  b = await makeOrg(["OWNER"]);
  for (const [org, name] of [[a, "Route Pub A"], [b, "Route Pub B"]] as const) {
    const res = await createProperty(org.actor("OWNER"), { name, city: "Indore", state: "MP", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1, basePrice: 3000 });
    if (!res.ok) throw new Error("setup");
    await setPropertyStatus(org.actor("OWNER"), res.property.id, "ACTIVE");
  }
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("public availability and quote routes", () => {
  it("answers for the host's own property", async () => {
    const av = await availabilityGET(req("/api/public/availability?property=route-pub-a", a.slug));
    expect(av.status).toBe(200);
    expect(await av.json()).toEqual({ blockedDates: [] });
    const q = await quoteGET(req(`/api/public/quote?property=route-pub-a&checkIn=${future(30)}&checkOut=${future(32)}&guests=2`, a.slug));
    expect(q.status).toBe(200);
    expect((await q.json()).quote).toMatchObject({ available: true, nightCount: 2, subtotal: 6000 });
  });
  it("gives one identical 404 for unknown org, no org, other org's property and unknown property", async () => {
    const calls = [
      req("/api/public/availability?property=route-pub-a", "no-such-org"),
      req("/api/public/availability?property=route-pub-a", null),
      req("/api/public/availability?property=route-pub-b", a.slug),
      req("/api/public/availability?property=ghost", a.slug),
    ];
    const bodies = await Promise.all((await Promise.all(calls.map((c) => availabilityGET(c)))).map(async (r) => [r.status, await r.text()]));
    expect(bodies.every((x) => x[0] === 404 && x[1] === bodies[0][1])).toBe(true);
  });
  it("rejects bad input with 400", async () => {
    expect((await quoteGET(req(`/api/public/quote?property=route-pub-a&checkIn=${future(32)}&checkOut=${future(30)}&guests=2`, a.slug))).status).toBe(400);
    expect((await quoteGET(req(`/api/public/quote?property=route-pub-a&checkIn=2020-01-01&checkOut=2020-01-03&guests=2`, a.slug))).status).toBe(400);
    expect((await quoteGET(req(`/api/public/quote?property=route-pub-a&checkIn=${future(30)}&checkOut=${future(32)}&guests=9`, a.slug))).status).toBe(400);
    expect((await availabilityGET(req("/api/public/availability?property=route-pub-a&from=2027-01-01&to=2030-01-01", a.slug))).status).toBe(400);
  });
  it("limits a single visitor to 60 requests a minute", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 62; i++) codes.push((await availabilityGET(req("/api/public/availability?property=route-pub-a", a.slug, "9.9.9.9"))).status);
    expect(codes.slice(0, 60).every((c) => c === 200)).toBe(true);
    expect(codes.slice(60)).toEqual([429, 429]);
    expect((await availabilityGET(req("/api/public/availability?property=route-pub-a", a.slug, "8.8.8.8"))).status).toBe(200);
  });
});
