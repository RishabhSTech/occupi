import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { apiRequest, cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { authenticateRequest, errorResponse } from "./api-guard";
import { ForbiddenError, NotFoundError } from "./permissions";

let a: TestOrg;
let b: TestOrg;

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("authenticateRequest", () => {
  it("returns 401 without a valid session", async () => {
    const none = await authenticateRequest(await apiRequest(a, null, "/api/x"));
    expect(none.ok === false && none.response.status).toBe(401);
  });

  it("returns 403 for a signed-in non-member and for a host with no organization", async () => {
    const outsider = await authenticateRequest(await apiRequest(a, b.actor("OWNER"), "/api/x"));
    expect(outsider.ok === false && outsider.response.status).toBe(403);
    const noOrg = await authenticateRequest(await apiRequest(a, a.actor("OWNER"), "/api/x", { slugHeader: null }));
    expect(noOrg.ok === false && noOrg.response.status).toBe(403);
  });

  it("returns the actor with the member's real role", async () => {
    const res = await authenticateRequest(await apiRequest(a, a.actor("STAFF"), "/api/x"));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.actor).toEqual(a.actor("STAFF"));
  });
});

describe("errorResponse", () => {
  it("maps domain errors to status codes", async () => {
    expect(errorResponse(new ForbiddenError("property:write")).status).toBe(403);
    expect(errorResponse(new NotFoundError("Property")).status).toBe(404);
    expect(errorResponse(new Error("Check-out must be after check-in")).status).toBe(400);
  });
});
