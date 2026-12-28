import { afterAll, describe, expect, it } from "vitest";
import { capturingSender } from "@/lib/email/capture";
import { cleanupFixtures, makeOrg } from "@/lib/testing/fixtures";
import { alertOwners } from "./owners";

afterAll(cleanupFixtures);

describe("alertOwners", () => {
  it("emails every owner and nobody else", async () => {
    const org = await makeOrg(["OWNER", "MANAGER", "STAFF"]);
    const sender = capturingSender();
    const n = await alertOwners(org.organizationId, "Feed broken", "Details", sender);
    expect(n).toBe(1);
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0].to).toMatch(/^owner-/);
    expect(sender.sent[0].subject).toBe("Feed broken");
  });
  it("sends nothing when the organization has no owner", async () => {
    const org = await makeOrg(["MANAGER"]);
    const sender = capturingSender();
    expect(await alertOwners(org.organizationId, "s", "b", sender)).toBe(0);
    expect(sender.sent).toHaveLength(0);
  });
});
