import type { MembershipRole } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { assertCan, can, ForbiddenError, type Action } from "./permissions";

const ACTIONS: Action[] = [
  "property:read",
  "property:write",
  "pricing:write",
  "reservation:read",
  "reservation:write",
  "block:write",
];

const ALLOWED: Record<MembershipRole, Action[]> = {
  OWNER: ACTIONS,
  MANAGER: ACTIONS,
  STAFF: ["property:read", "reservation:read", "reservation:write", "block:write"],
  OWNER_PORTAL: ["property:read", "reservation:read"],
  CLEANER: [],
};

describe("permissions", () => {
  for (const [role, allowed] of Object.entries(ALLOWED) as [MembershipRole, Action[]][]) {
    for (const action of ACTIONS) {
      it(`${role} ${allowed.includes(action) ? "may" : "may not"} ${action}`, () => {
        expect(can(role, action)).toBe(allowed.includes(action));
      });
    }
  }

  it("assertCan throws ForbiddenError when the role lacks the action", () => {
    const staff = { userId: "u", organizationId: "o", role: "STAFF" as const };
    expect(() => assertCan(staff, "pricing:write")).toThrow(ForbiddenError);
    expect(() => assertCan(staff, "block:write")).not.toThrow();
  });
});
