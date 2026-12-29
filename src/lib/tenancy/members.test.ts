import { afterAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/auth/permissions";
import { LimitError } from "@/lib/billing/entitlements";
import { adminDb, db } from "@/lib/db/client";
import { cleanupFixtures, makeOrg } from "@/lib/testing/fixtures";
import { addMember, listMembers, removeMember } from "./members";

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

describe("listMembers and removeMember", () => {
  it("is owner-only, stays inside the organization and never removes an owner", async () => {
    const org = await makeOrg(["OWNER", "MANAGER", "STAFF"]);
    const other = await makeOrg(["OWNER"]);
    await expect(listMembers(org.actor("MANAGER"))).rejects.toBeInstanceOf(ForbiddenError);
    const members = await listMembers(org.actor("OWNER"));
    expect(members.map((m) => m.role).sort()).toEqual(["MANAGER", "OWNER", "STAFF"]);
    const staff = members.find((m) => m.role === "STAFF")!;
    const owner = members.find((m) => m.role === "OWNER")!;
    await expect(removeMember(other.actor("OWNER"), staff.id)).rejects.toThrow();
    await expect(removeMember(org.actor("OWNER"), owner.id)).rejects.toThrow();
    await removeMember(org.actor("OWNER"), staff.id);
    expect(await listMembers(org.actor("OWNER"))).toHaveLength(2);
  });
});
