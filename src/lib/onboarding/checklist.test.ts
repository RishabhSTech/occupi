import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/auth/permissions";
import { adminDb, db } from "@/lib/db/client";
import { addFeed } from "@/lib/ical/feeds";
import { createOrRotateExportToken } from "@/lib/ical/export";
import { connectMailbox } from "@/lib/mailbox/connection";
import { matchPropertyByHint } from "@/lib/mailbox/match-property";
import { withTenant } from "@/lib/db/tenant";
import { addPhoto } from "@/lib/property/photos";
import { createProperty, setPropertyStatus } from "@/lib/property/properties";
import { getPublicProperty, listPublicProperties } from "@/lib/site/public";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { getChecklist } from "./checklist";
import { createSampleProperty, removeSampleData } from "./sample";

let a: TestOrg;
const done = async (org: TestOrg) => Object.fromEntries((await getChecklist(org.actor("OWNER"))).steps.map((s) => [s.id, s.done]));

beforeAll(async () => {
  a = await makeOrg();
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("sample data", () => {
  it("creates one sample, never twice, hidden from public site, matcher and calendar links", async () => {
    const first = await createSampleProperty(a.actor("OWNER"));
    const second = await createSampleProperty(a.actor("MANAGER"));
    expect(second.id).toBe(first.id);
    expect(await adminDb.property.count({ where: { organizationId: a.organizationId, isSample: true } })).toBe(1);
    expect(await listPublicProperties(a.organizationId)).toEqual([]);
    expect(await getPublicProperty(a.organizationId, "sample-villa")).toBeNull();
    expect(await withTenant(a.actor("OWNER"), (tx) => matchPropertyByHint(tx, "Sample Villa"))).toBeNull();
    const unit = await adminDb.unit.findFirstOrThrow({ where: { propertyId: first.id } });
    await expect(createOrRotateExportToken(a.actor("OWNER"), unit.id, "AIRBNB")).rejects.toThrow(/sample/i);
    await expect(addFeed(a.actor("OWNER"), { unitId: unit.id, source: "AIRBNB", url: "https://example.com/x.ics" })).rejects.toThrow(/sample/i);
  });
  it("does not count as the host's own property", async () => {
    expect(await done(a)).toMatchObject({ business: true, property: false, photo: false, price: false, live: false, calendar: false });
  });
  it("is closed to staff and removes only the sample", async () => {
    await expect(createSampleProperty(a.actor("STAFF"))).rejects.toBeInstanceOf(ForbiddenError);
    const real = await createProperty(a.actor("OWNER"), { name: "Real Home", city: "Indore", state: "MP", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1, basePrice: 3000 });
    expect(real.ok).toBe(true);
    await removeSampleData(a.actor("OWNER"));
    expect(await adminDb.property.count({ where: { organizationId: a.organizationId, isSample: true } })).toBe(0);
    expect(await adminDb.property.count({ where: { organizationId: a.organizationId, slug: "real-home" } })).toBe(1);
    await expect(removeSampleData(a.actor("STAFF"))).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("checklist", () => {
  it("is derived from real data and flips back when the data goes", async () => {
    const org = await makeOrg(["OWNER"]);
    expect(await done(org)).toEqual({ business: true, property: false, photo: false, price: false, live: false, inbox: false, calendar: false });
    const res = await createProperty(org.actor("OWNER"), { name: "Lake House", city: "Indore", state: "MP", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1, basePrice: 0 });
    if (!res.ok) throw new Error("setup");
    expect(await done(org)).toMatchObject({ property: true, price: false, live: false });
    await adminDb.property.update({ where: { id: res.property.id }, data: { basePrice: 4500 } });
    await addPhoto(org.actor("OWNER"), res.property.id, { url: "https://img.example.com/1.jpg" });
    await setPropertyStatus(org.actor("OWNER"), res.property.id, "ACTIVE");
    expect(await done(org)).toMatchObject({ property: true, photo: true, price: true, live: true });
    await connectMailbox(org.actor("OWNER"), { email: "h@example.com", imapHost: "imap.example.com", imapPort: 993, imapSecure: true, password: "pw" }, { testLogin: async () => ({ ok: true }) });
    const unit = await adminDb.unit.findFirstOrThrow({ where: { propertyId: res.property.id } });
    await addFeed(org.actor("OWNER"), { unitId: unit.id, source: "AIRBNB", url: "https://example.com/x.ics" });
    const all = await getChecklist(org.actor("OWNER"));
    expect(all).toMatchObject({ doneCount: 7, total: 7 });
    await adminDb.property.delete({ where: { id: res.property.id } });
    expect(await done(org)).toMatchObject({ property: false, photo: false, price: false, live: false, calendar: false, inbox: true });
  });
  it("is readable by staff", async () => {
    expect((await getChecklist(a.actor("STAFF"))).total).toBe(7);
  });
});

describe("checklist links", () => {
  it("gives every step a label and an admin link", async () => {
    const org = await makeOrg(["OWNER"]);
    const list = await getChecklist(org.actor("OWNER"));
    expect(list.steps.every((s) => s.label.length > 0 && s.href.startsWith("/admin"))).toBe(true);
  });
});
