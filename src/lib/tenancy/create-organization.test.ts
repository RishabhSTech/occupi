import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";
import { createOrganization } from "@/lib/tenancy/create-organization";

const run = randomUUID().slice(0, 8);
let userA: string;
let userB: string;
const slugs: string[] = [];
function freshSlug(tag: string): string {
  const slug = `${tag}-${run}`;
  slugs.push(slug);
  return slug;
}

beforeAll(async () => {
  const [a, b] = await Promise.all(
    ["a", "b"].map((n) => adminDb.user.create({ data: { email: `${n}-org-${run}@example.com` } })),
  );
  [userA, userB] = [a.id, b.id];
});

afterAll(async () => {
  await adminDb.organization.deleteMany({ where: { slug: { in: slugs } } });
  await adminDb.user.deleteMany({ where: { id: { in: [userA, userB] } } });
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("createOrganization", () => {
  it("creates the organization with India defaults and an OWNER membership", async () => {
    const slug = freshSlug("lime-kraft");
    const result = await createOrganization({ userId: userA, name: "Lime Kraft", slug });
    expect(result).toMatchObject({ ok: true, slug });

    const org = await adminDb.organization.findUniqueOrThrow({ where: { slug }, include: { memberships: true } });
    expect(org).toMatchObject({ name: "Lime Kraft", currency: "INR", timezone: "Asia/Kolkata", plan: "FREE", status: "ACTIVE" });
    expect(org.memberships).toEqual([expect.objectContaining({ userId: userA, role: "OWNER" })]);
  });

  it("returns SLUG_TAKEN for a duplicate and leaves no orphan organization", async () => {
    const slug = freshSlug("dup");
    expect(await createOrganization({ userId: userA, name: "First", slug })).toMatchObject({ ok: true });
    const before = await adminDb.organization.count();
    expect(await createOrganization({ userId: userB, name: "Second", slug })).toEqual({ ok: false, reason: "SLUG_TAKEN" });
    expect(await adminDb.organization.count()).toBe(before);
    expect(await adminDb.membership.count({ where: { userId: userB } })).toBe(0);
  });

  it("normalises the slug before checking it", async () => {
    const slug = freshSlug("norm");
    const result = await createOrganization({ userId: userA, name: "Norm", slug: `  ${slug.toUpperCase()}  ` });
    expect(result).toMatchObject({ ok: true, slug });
  });

  it("rejects reserved and unusable slugs", async () => {
    expect(await createOrganization({ userId: userA, name: "X", slug: "Admin" })).toEqual({ ok: false, reason: "SLUG_INVALID" });
    expect(await createOrganization({ userId: userA, name: "X", slug: "!!!" })).toEqual({ ok: false, reason: "SLUG_INVALID" });
    expect(await createOrganization({ userId: userA, name: "X", slug: "ab" })).toEqual({ ok: false, reason: "SLUG_INVALID" });
  });

  it("refuses a name too long for the branding form", async () => {
    expect(await createOrganization({ userId: userA, name: "x".repeat(81), slug: freshSlug("long") })).toEqual({ ok: false, reason: "NAME_TOO_LONG" });
  });
  it("rejects a blank name", async () => {
    expect(await createOrganization({ userId: userA, name: "   ", slug: freshSlug("blank") })).toEqual({ ok: false, reason: "NAME_EMPTY" });
  });

  it("creates exactly one organization when two people race for the same slug", async () => {
    const slug = freshSlug("race");
    const results = await Promise.all([
      createOrganization({ userId: userA, name: "Racer A", slug }),
      createOrganization({ userId: userB, name: "Racer B", slug }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, reason: "SLUG_TAKEN" }]);
    expect(await adminDb.organization.count({ where: { slug } })).toBe(1);
  });

  it("keeps the new organization invisible to other users", async () => {
    const slug = freshSlug("private");
    await createOrganization({ userId: userA, name: "Private", slug });
    const seenByB = await withTenant({ userId: userB }, (tx) => tx.organization.findMany({ where: { slug } }));
    expect(seenByB).toEqual([]);
    const seenByA = await withTenant({ userId: userA }, (tx) => tx.organization.findMany({ where: { slug } }));
    expect(seenByA).toHaveLength(1);
  });
});
