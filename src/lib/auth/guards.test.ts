import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { findMembership } from "@/lib/auth/guards";

const run = randomUUID().slice(0, 8);
let orgA: string;
let orgB: string;
let ownerA: string;
let staffB: string;
let stranger: string;

beforeAll(async () => {
  const [a, b] = await Promise.all(
    ["ga", "gb"].map((s) => adminDb.organization.create({ data: { slug: `${s}-${run}`, name: s } })),
  );
  [orgA, orgB] = [a.id, b.id];
  const users = await Promise.all(
    ["owner", "staff", "stranger"].map((n) => adminDb.user.create({ data: { email: `${n}-guard-${run}@example.com` } })),
  );
  [ownerA, staffB, stranger] = users.map((u) => u.id);
  await adminDb.membership.createMany({
    data: [
      { organizationId: orgA, userId: ownerA, role: "OWNER" },
      { organizationId: orgB, userId: staffB, role: "STAFF" },
    ],
  });
});

afterAll(async () => {
  await adminDb.organization.deleteMany({ where: { id: { in: [orgA, orgB] } } });
  await adminDb.user.deleteMany({ where: { id: { in: [ownerA, staffB, stranger] } } });
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("findMembership", () => {
  it("returns the user's role in their own organization", async () => {
    expect(await findMembership(ownerA, `ga-${run}`)).toEqual({ userId: ownerA, organizationId: orgA, role: "OWNER" });
    expect(await findMembership(staffB, `gb-${run}`)).toEqual({ userId: staffB, organizationId: orgB, role: "STAFF" });
  });

  it("returns null for a signed-in user of another organization", async () => {
    expect(await findMembership(ownerA, `gb-${run}`)).toBeNull();
    expect(await findMembership(stranger, `ga-${run}`)).toBeNull();
  });

  it("returns null for an unknown slug, indistinguishable from a non-member", async () => {
    expect(await findMembership(ownerA, "does-not-exist-zzz")).toBeNull();
    expect(await findMembership(ownerA, "")).toBeNull();
  });
});
