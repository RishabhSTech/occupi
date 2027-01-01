import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { parseISODate as d } from "@/lib/dates";
import { createProperty } from "@/lib/property/properties";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { getGuestInvoiceHtml, guestInvoiceState, invoiceLines, issueGuestInvoice, saveGstSettings } from "./guest-invoice";

const details = { legalName: "Lake Stays LLP", gstin: "23ABCDE1234F1Z5", gstAddress: "1 Lake Road, Indore" };
const NOW = new Date("2027-01-10T10:00:00Z");
let a: TestOrg;
let b: TestOrg;

async function booking(org: TestOrg, total: number, over: Record<string, unknown> = {}) {
  const res = await createProperty(org.actor("OWNER"), { city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 5_000, name: `Home ${Math.random().toString(36).slice(2, 8)}` });
  if (!res.ok) throw new Error("setup");
  const unit = await adminDb.unit.findFirstOrThrow({ where: { propertyId: res.property.id } });
  const guest = await adminDb.guest.create({ data: { organizationId: org.organizationId, name: "<Asha>" } });
  const r = await adminDb.reservation.create({
    data: {
      organizationId: org.organizationId, propertyId: res.property.id, unitId: unit.id, guestId: guest.id,
      code: `G${Math.random().toString(36).slice(2, 8)}`, checkIn: d("2027-01-12"), checkOut: d("2027-01-14"), adults: 2, nights: 2,
      status: "CONFIRMED", total, ...over,
    },
  });
  return r.id;
}

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg();
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("invoiceLines", () => {
  it("keeps the booking's own tax, and reads a typed amount as including GST", () => {
    expect(invoiceLines(1_050_000, 50_000, 2)).toEqual([{ ratePercent: 5, taxablePaise: 1_000_000, cgstPaise: 25_000, sgstPaise: 25_000 }]);
    expect(invoiceLines(2_360_000, 360_000, 2)).toEqual([{ ratePercent: 18, taxablePaise: 2_000_000, cgstPaise: 180_000, sgstPaise: 180_000 }]);
    expect(invoiceLines(1_050_000, 0, 2)).toEqual([{ ratePercent: 5, taxablePaise: 1_000_000, cgstPaise: 25_000, sgstPaise: 25_000 }]);
  });

  it("splits a stay with nights at both rates", () => {
    // Rs 5,000 at 5% and Rs 10,000 at 18%.
    expect(invoiceLines(1_705_000, 205_000, 2)).toEqual([
      { ratePercent: 5, taxablePaise: 500_000, cgstPaise: 12_500, sgstPaise: 12_500 },
      { ratePercent: 18, taxablePaise: 1_000_000, cgstPaise: 90_000, sgstPaise: 90_000 },
    ]);
  });
});

describe("guest GST invoice", () => {
  it("is off until the add-on is switched on and the details are saved", async () => {
    const id = await booking(a, 10_500, { taxes: 500 });
    const owner = a.actor("OWNER");
    expect(await guestInvoiceState(owner, id)).toEqual({ state: "off" });
    await expect(saveGstSettings(owner, details)).rejects.toThrow("not switched on");
    await expect(issueGuestInvoice(owner, id, {}, NOW)).rejects.toThrow("not switched on");
    await adminDb.subscription.update({ where: { organizationId: a.organizationId }, data: { gstAddon: true } });
    expect(await guestInvoiceState(owner, id)).toMatchObject({ state: "blocked" });
    await expect(saveGstSettings(owner, { ...details, gstin: "123" })).rejects.toThrow("GSTIN");
    await saveGstSettings(owner, details);
    expect(await guestInvoiceState(owner, id)).toEqual({ state: "ready", inclusive: false });
  });

  it("numbers invoices in order, issues each once and escapes what was typed", async () => {
    await adminDb.subscription.update({ where: { organizationId: a.organizationId }, data: { gstAddon: true } });
    await saveGstSettings(a.actor("OWNER"), details);
    const staff = a.actor("STAFF");
    const first = await booking(a, 10_500, { taxes: 500 });
    const second = await booking(a, 10_500);
    const one = await issueGuestInvoice(staff, first, {}, NOW);
    expect(await issueGuestInvoice(staff, first, {}, NOW)).toEqual(one);
    const two = await issueGuestInvoice(staff, second, {}, NOW);
    expect([one.number, two.number]).toEqual(["INV/26-27/0001", "INV/26-27/0002"]);
    const html = await getGuestInvoiceHtml(staff, first);
    expect(html).toContain("&lt;Asha&gt;");
    expect(html).toContain("Lake Stays LLP");
  });

  it("refuses test, unconfirmed and site-collected bookings, and another business's", async () => {
    await adminDb.subscription.update({ where: { organizationId: a.organizationId }, data: { gstAddon: true } });
    await saveGstSettings(a.actor("OWNER"), details);
    const owner = a.actor("OWNER");
    await expect(issueGuestInvoice(owner, await booking(a, 9_000, { status: "PENDING" }), {}, NOW)).rejects.toThrow("confirmed");
    await expect(issueGuestInvoice(owner, await booking(a, 9_000, { source: "AIRBNB" }), {}, NOW)).rejects.toThrow("Airbnb");
    const theirs = await booking(b, 9_000);
    await expect(issueGuestInvoice(owner, theirs, {}, NOW)).rejects.toThrow("not found");
    expect(await getGuestInvoiceHtml(owner, theirs)).toBeNull();
  });
});
