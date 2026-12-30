import type { MembershipRole } from "@prisma/client";

/** The signed-in person acting inside one organization. Built by the route guard, never from client input. */
export type Actor = { userId: string; organizationId: string; role: MembershipRole };

export type Action =
  | "property:read"
  | "property:write"
  | "pricing:write"
  | "reservation:read"
  | "reservation:write"
  | "block:write"
  | "members:write";

const ALL: Action[] = [
  "property:read",
  "property:write",
  "pricing:write",
  "reservation:read",
  "reservation:write",
  "block:write",
];
// Only owners manage the team and billing.

const ALLOWED: Record<MembershipRole, ReadonlySet<Action>> = {
  OWNER: new Set<Action>([...ALL, "members:write"]),
  MANAGER: new Set(ALL),
  STAFF: new Set<Action>(["property:read", "reservation:read", "reservation:write", "block:write"]),
  OWNER_PORTAL: new Set<Action>(["property:read", "reservation:read"]),
  // Cleaners only reach their task list in the back office, which has its own role checks.
  CLEANER: new Set<Action>(),
};

export function can(role: MembershipRole, action: Action): boolean {
  return ALLOWED[role].has(action);
}

export class ForbiddenError extends Error {
  constructor(action: Action) {
    super(`Your role cannot do this (${action}).`);
    this.name = "ForbiddenError";
  }
}

/** Also raised for rows of another organization: row-level security hides them, so they look missing. */
export class NotFoundError extends Error {
  constructor(what = "Record") {
    super(`${what} not found.`);
    this.name = "NotFoundError";
  }
}

export function assertCan(actor: Actor, action: Action): void {
  if (!can(actor.role, action)) throw new ForbiddenError(action);
}
