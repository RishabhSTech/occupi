import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { addFeed } from "@/lib/ical/feeds";
import { createProperty, setPropertyStatus } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { syncOnOpen } from "./on-open";

let org: TestOrg;
let feedId: string;
let unitId: string;

beforeAll(async () => {
  process.env.ENCRYPTION_KEY ??= Buffer.alloc(32, 1).toString("base64");
  org = await makeOrg(["OWNER"]);
  const made = await createProperty(org.actor("OWNER"), { name: "Open Home", city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 10_000 });
  if (!made.ok) throw new Error("setup");
  await setPropertyStatus(org.actor("OWNER"), made.property.id, "ACTIVE");
  unitId = (await adminDb.unit.findFirstOrThrow({ where: { propertyId: made.property.id } })).id;
  feedId = (await addFeed(org.actor("OWNER"), { unitId, source: "AIRBNB", url: "https://example.com/x.ics" })).id;
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("checking calendars when a host opens the dashboard", () => {
  it("reads a due calendar once, and not again until it is due", async () => {
    let reads = 0;
    const fetchText = async () => {
      reads++;
      return "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:x\r\nDTSTART;VALUE=DATE:20270310\r\nDTEND;VALUE=DATE:20270312\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
    };
    const now = new Date(Date.now() + 60_000);
    await syncOnOpen(org.organizationId, { fetchText, now, extractor: null });
    await syncOnOpen(org.organizationId, { fetchText, now, extractor: null });
    expect(reads).toBe(1);
    expect(await adminDb.inventoryNight.count({ where: { unitId, feedId } })).toBe(2);
  });
});
