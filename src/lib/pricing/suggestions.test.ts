import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";
import { cleanupFixtures, makeOrg, seedProperty, type TestOrg } from "@/lib/testing/fixtures";
import { chooseSuggestions, loadSuggestions, StaleSuggestionError } from "./suggestions";

const today = "2027-01-02";
let a: TestOrg;
let b: TestOrg;
let home: { propertyId: string };

beforeAll(async () => {
  a = await makeOrg(["OWNER"]);
  b = await makeOrg(["OWNER"]);
  home = await seedProperty(a.organizationId, "Suggest Home", { basePrice: 5000 });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

const load = (org: TestOrg) =>
  withTenant({ organizationId: org.organizationId }, (tx) => loadSuggestions(tx, { organizationId: org.organizationId, today }));
const choose = (org: TestOrg, action: "use" | "skip", nights: { date: string; price: number }[]) =>
  withTenant({ organizationId: org.organizationId }, (tx) =>
    chooseSuggestions(tx, { organizationId: org.organizationId, today, propertyId: home.propertyId, action, nights }),
  );

describe("price suggestions for a business with one home", () => {
  it("suggests, then saves a used price and forgets a skipped one", async () => {
    const [{ suggestions, lowest }] = (await load(a)).homes;
    expect(lowest).toBe(4000);
    const holiday = suggestions.find((s) => s.date === "2027-01-23")!;
    expect(holiday.suggested).toBe(6000);
    const other = suggestions.find((s) => s.date === "2027-01-24")!;

    await choose(a, "use", [{ date: holiday.date, price: holiday.suggested }]);
    await choose(a, "skip", [{ date: other.date, price: other.suggested }]);

    const rates = await adminDb.dailyRate.findMany({ where: { propertyId: home.propertyId } });
    expect(rates.map((r) => [r.date.toISOString().slice(0, 10), Number(r.price)])).toEqual([["2027-01-23", 6000]]);
    const after = (await load(a)).homes[0].suggestions.map((s) => s.date);
    expect(after).not.toContain("2027-01-23");
    expect(after).not.toContain("2027-01-24");
    expect(after).toContain("2027-01-25");
  });

  it("refuses a price that is not what is suggested now", async () => {
    await expect(choose(a, "use", [{ date: "2027-01-25", price: 1 }])).rejects.toThrow(StaleSuggestionError);
  });

  it("drops a holiday the business switched off", async () => {
    await adminDb.organization.update({ where: { id: a.organizationId }, data: { offHolidays: ["republic-day-2027"] } });
    expect((await load(a)).homes[0].suggestions.map((s) => s.date)).not.toContain("2027-01-25");
  });

  it("shows and changes nothing for another business", async () => {
    expect((await load(b)).homes).toEqual([]);
    await expect(choose(b, "use", [{ date: "2027-03-20", price: 6000 }])).rejects.toThrow(StaleSuggestionError);
  });
});
