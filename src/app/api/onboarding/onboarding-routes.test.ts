import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { apiRequest, cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { GET } from "./route";
import { DELETE, POST } from "./sample/route";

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

describe("onboarding routes", () => {
  it("answers 401 and 403 like every other route", async () => {
    expect((await GET(await apiRequest(a, null, "/api/onboarding"))).status).toBe(401);
    expect((await GET(await apiRequest(a, b.actor("OWNER"), "/api/onboarding"))).status).toBe(403);
    expect((await POST(await apiRequest(a, a.actor("STAFF"), "/api/onboarding/sample", { method: "POST" }))).status).toBe(403);
  });
  it("shows the checklist, creates and removes the sample", async () => {
    expect((await (await GET(await apiRequest(a, a.actor("STAFF"), "/api/onboarding"))).json()).checklist.doneCount).toBe(1);
    expect((await POST(await apiRequest(a, a.actor("OWNER"), "/api/onboarding/sample", { method: "POST" }))).status).toBe(201);
    expect(await adminDb.property.count({ where: { organizationId: a.organizationId, isSample: true } })).toBe(2);
    expect((await DELETE(await apiRequest(a, a.actor("OWNER"), "/api/onboarding/sample", { method: "DELETE" }))).status).toBe(200);
    expect(await adminDb.property.count({ where: { organizationId: a.organizationId, isSample: true } })).toBe(0);
  });
});
