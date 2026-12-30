import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getCalendarGrid } from "@/lib/dashboard/calendar-grid";
import { getToday } from "@/lib/dashboard/today";
import { toISODate, todayIST } from "@/lib/dates";
import { adminDb, db } from "@/lib/db/client";
import { listPublicProperties } from "@/lib/site/public";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { removeSampleData } from "./sample";
import { hasTestData, loadTestData } from "./test-data";

let a: TestOrg;
beforeAll(async () => {
  a = await makeOrg(["OWNER"], { plan: "FREE" });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("test data", () => {
  it("fills the dashboard when asked for, once, and stays off the public site", async () => {
    const owner = a.actor("OWNER");
    await loadTestData(owner);
    await loadTestData(owner);
    expect(await adminDb.reservation.count({ where: { organizationId: a.organizationId } })).toBe(10);
    const shown = await getToday(owner, new Date(), { withSample: true });
    expect(shown.arrivals.length).toBeGreaterThan(0);
    expect(shown.departures.length).toBeGreaterThan(0);
    expect((await getToday(owner)).arrivals).toEqual([]);
    const grid = await getCalendarGrid(owner, { from: toISODate(todayIST()), days: 14, withSample: true });
    expect(grid.rows).toHaveLength(2);
    expect(await listPublicProperties(a.organizationId)).toEqual([]);
    expect(await hasTestData(owner)).toBe(true);
  });
  it("leaves nothing behind when removed", async () => {
    await removeSampleData(a.actor("OWNER"));
    const where = { organizationId: a.organizationId };
    expect(await adminDb.property.count({ where })).toBe(0);
    expect(await adminDb.reservation.count({ where })).toBe(0);
    expect(await adminDb.guest.count({ where })).toBe(0);
    expect(await adminDb.inventoryNight.count({ where })).toBe(0);
    expect(await adminDb.enquiry.count({ where })).toBe(0);
    expect(await adminDb.cleaningTask.count({ where })).toBe(0);
    expect(await adminDb.maintenanceTask.count({ where })).toBe(0);
    expect(await adminDb.review.count({ where })).toBe(0);
  });
});
