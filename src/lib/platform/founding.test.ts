import { afterAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { cleanupFixtures, makeOrg } from "@/lib/testing/fixtures";
import { foundingSeatsLeft } from "./founding";

afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("foundingSeatsLeft", () => {
  it("counts founding organizations out of 100 and never goes below zero", async () => {
    const before = await foundingSeatsLeft();
    expect(before.total).toBe(100);
    expect(before.left).toBe(Math.max(0, 100 - before.taken));
    const org = await makeOrg(["OWNER"]);
    await adminDb.subscription.upsert({ where: { organizationId: org.organizationId }, create: { organizationId: org.organizationId, plan: "FREE", status: "ACTIVE", founding: true }, update: { founding: true } });
    const after = await foundingSeatsLeft();
    expect(after.taken).toBe(before.taken + 1);
    expect(after.left).toBe(Math.max(0, 100 - after.taken));
    expect(after.left).toBeGreaterThanOrEqual(0);
  });
});
