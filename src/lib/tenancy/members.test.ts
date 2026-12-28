import { afterAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/auth/permissions";
import { LimitError } from "@/lib/billing/entitlements";
import { adminDb, db } from "@/lib/db/client";
import { cleanupFixtures, makeOrg } from "@/lib/testing/fixtures";
import { addMember } from "./members";

afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("addMember", () => {
  it("adds a member, creating the user if needed, and is owner-only", async () => {
    const org = await makeOrg(["OWNER", "MANAGER"]);
    await expect(addMember(org.actor("MANAGER"), { email: "new@example.com", role: "STAFF" })).rejects.toBeInstanceOf(ForbiddenError);
    await addMember(org.actor("OWNER"), { email: "New@Example.com", role: "STAFF" });
    expect(await adminDb.membership.count({ where: { organizationId: org.organizationId } })).toBe(3);
    await expect(addMember(org.actor("OWNER"), { email: "new@example.com", role: "STAFF" })).rejects.toThrow(/already/i);
    await adminDb.user.deleteMany({ where: { email: "new@example.com" } });
  });
  it("rejects a bad email or role", async () => {
    const org = await makeOrg(["OWNER"]);
    await expect(addMember(org.actor("OWNER"), { email: "nope", role: "STAFF" })).rejects.toThrow();
    await expect(addMember(org.actor("OWNER"), { email: "x@example.com", role: "OWNER" as never })).rejects.toThrow();
  });
  it("FREE allows 2 members and no portal member", async () => {
    const org = await makeOrg(["OWNER"], { plan: "FREE" });
    await expect(addMember(org.actor("OWNER"), { email: "p@example.com", role: "OWNER_PORTAL" })).rejects.toMatchObject({ limit: "ownerPortal" });
    await addMember(org.actor("OWNER"), { email: "s1@example.com", role: "STAFF" });
    await expect(addMember(org.actor("OWNER"), { email: "s2@example.com", role: "STAFF" })).rejects.toBeInstanceOf(LimitError);
    await adminDb.user.deleteMany({ where: { email: { in: ["s1@example.com", "p@example.com", "s2@example.com"] } } });
  });
});
