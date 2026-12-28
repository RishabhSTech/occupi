import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, createDbClient, db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";

const run = randomUUID().slice(0, 8);
let orgA: string;
let orgB: string;
let emptyOrg: string;
let userU: string;
let userV: string;
let userW: string;

beforeAll(async () => {
  const a = await adminDb.organization.create({ data: { slug: `a-${run}`, name: "A" } });
  const b = await adminDb.organization.create({ data: { slug: `b-${run}`, name: "B" } });
  const e = await adminDb.organization.create({ data: { slug: `e-${run}`, name: "Empty" } });
  [orgA, orgB, emptyOrg] = [a.id, b.id, e.id];
  await adminDb.property.createMany({
    data: [
      { organizationId: orgA, slug: "villa", name: "A villa" },
      { organizationId: orgA, slug: "flat", name: "A flat" },
      { organizationId: orgB, slug: "villa", name: "B villa" },
    ],
  });
  const [u, v, w] = await Promise.all(
    ["u", "v", "w"].map((n) => adminDb.user.create({ data: { email: `${n}-${run}@example.com`, name: n } })),
  );
  [userU, userV, userW] = [u.id, v.id, w.id];
  await adminDb.membership.createMany({
    data: [
      { organizationId: orgA, userId: userU, role: "OWNER" },
      { organizationId: orgB, userId: userU, role: "MANAGER" },
      { organizationId: orgA, userId: userV, role: "STAFF" },
    ],
  });
});

afterAll(async () => {
  await adminDb.organization.deleteMany({ where: { id: { in: [orgA, orgB, emptyOrg] } } });
  await adminDb.user.deleteMany({ where: { id: { in: [userU, userV, userW] } } });
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("withTenant", () => {
  it("returns only the active organization's properties", async () => {
    const rows = await withTenant({ organizationId: orgA }, (tx) => tx.property.findMany());
    expect(rows.map((r) => r.name).sort()).toEqual(["A flat", "A villa"]);
  });

  it("returns zero rows with no tenant context", async () => {
    expect(await db.property.findMany()).toEqual([]);
    expect(await withTenant({}, (tx) => tx.property.findMany())).toEqual([]);
    expect(await db.organization.findMany()).toEqual([]);
  });

  it("rejects inserting a row for another organization", async () => {
    await expect(
      withTenant({ organizationId: orgA }, (tx) =>
        tx.property.create({ data: { organizationId: orgB, slug: "sneaky", name: "x" } }),
      ),
    ).rejects.toThrow();
    const sneaked = await adminDb.property.count({ where: { slug: "sneaky" } });
    expect(sneaked).toBe(0);
  });

  it("does not update or delete another organization's rows", async () => {
    const updated = await withTenant({ organizationId: orgA }, (tx) =>
      tx.property.updateMany({ where: { organizationId: orgB }, data: { name: "hacked" } }),
    );
    const deleted = await withTenant({ organizationId: orgA }, (tx) =>
      tx.property.deleteMany({ where: { organizationId: orgB } }),
    );
    expect(updated.count).toBe(0);
    expect(deleted.count).toBe(0);
    expect(await adminDb.property.count({ where: { organizationId: orgB, name: "B villa" } })).toBe(1);
  });

  it("does not leak context across pooled connections", async () => {
    const single = createDbClient(process.env.DATABASE_URL!, 1);
    try {
      const inside = await withTenant({ organizationId: orgA }, (tx) => tx.property.findMany(), single);
      expect(inside).toHaveLength(2);
      expect(await single.property.findMany()).toEqual([]);
      expect(await single.organization.findMany()).toEqual([]);
    } finally {
      await single.$disconnect();
    }
  });

  it("scopes memberships by user", async () => {
    const mine = await withTenant({ userId: userU }, (tx) => tx.membership.findMany());
    expect(mine.map((m) => m.userId)).toEqual([userU, userU]);
    expect(mine.map((m) => m.organizationId).sort()).toEqual([orgA, orgB].sort());
  });

  it("shows a user only the organizations they belong to", async () => {
    const orgs = await withTenant({ userId: userV }, (tx) => tx.organization.findMany());
    expect(orgs.map((o) => o.id)).toEqual([orgA]);
  });

  it("lets a user add themselves only to an organization that has no members yet", async () => {
    await expect(
      withTenant({ userId: userW }, (tx) =>
        tx.membership.create({ data: { organizationId: orgA, userId: userW, role: "OWNER" } }),
      ),
    ).rejects.toThrow();

    const first = await withTenant({ userId: userW }, (tx) =>
      tx.membership.create({ data: { organizationId: emptyOrg, userId: userW, role: "OWNER" } }),
    );
    expect(first.organizationId).toBe(emptyOrg);

    await expect(
      withTenant({ userId: userV }, (tx) =>
        tx.membership.create({ data: { organizationId: emptyOrg, userId: userV, role: "OWNER" } }),
      ),
    ).rejects.toThrow();
  });
});
