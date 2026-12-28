import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { apiRequest, cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { GET as listGET, POST as createPOST } from "./route";
import { GET as oneGET, PATCH as onePATCH } from "./[id]/route";

let a: TestOrg;
let b: TestOrg;
const body = { name: "Route Villa", city: "Indore", state: "MP", maxGuests: 4, bedrooms: 2, bathrooms: 1, beds: 2, basePrice: 9000 };
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("property routes", () => {
  it("creates a property (201), lists it, reads it and activates it", async () => {
    const res = await createPOST(await apiRequest(a, a.actor("OWNER"), "/api/properties", { method: "POST", body }));
    expect(res.status).toBe(201);
    const { property } = await res.json();
    expect(property.slug).toBe("route-villa");

    const list = await (await listGET(await apiRequest(a, a.actor("STAFF"), "/api/properties"))).json();
    expect(list.properties.map((p: { id: string }) => p.id)).toContain(property.id);

    const one = await oneGET(await apiRequest(a, a.actor("STAFF"), `/api/properties/${property.id}`), ctx(property.id));
    expect(one.status).toBe(200);

    const patched = await onePATCH(
      await apiRequest(a, a.actor("MANAGER"), `/api/properties/${property.id}`, { method: "PATCH", body: { status: "ACTIVE", basePrice: 9500 } }),
      ctx(property.id),
    );
    expect(patched.status).toBe(200);
    expect((await patched.json()).property).toMatchObject({ status: "ACTIVE", basePrice: "9500" });
  });

  it("refuses staff creating a property (403) and anonymous callers (401)", async () => {
    expect((await createPOST(await apiRequest(a, a.actor("STAFF"), "/api/properties", { method: "POST", body: { ...body, name: "Nope Villa" } }))).status).toBe(403);
    expect((await createPOST(await apiRequest(a, null, "/api/properties", { method: "POST", body }))).status).toBe(401);
  });

  it("returns 400 for invalid input and 409 for a taken slug", async () => {
    expect((await createPOST(await apiRequest(a, a.actor("OWNER"), "/api/properties", { method: "POST", body: { ...body, basePrice: -1 } }))).status).toBe(400);
    expect((await createPOST(await apiRequest(a, a.actor("OWNER"), "/api/properties", { method: "POST", body: { ...body, name: "Other Name", slug: "route-villa" } }))).status).toBe(409);
  });

  it("returns 404 for another organization's property id", async () => {
    const theirs = await createPOST(await apiRequest(b, b.actor("OWNER"), "/api/properties", { method: "POST", body: { ...body, name: "Their Villa" } }));
    const id = (await theirs.json()).property.id;
    expect((await oneGET(await apiRequest(a, a.actor("OWNER"), `/api/properties/${id}`), ctx(id))).status).toBe(404);
    expect((await onePATCH(await apiRequest(a, a.actor("OWNER"), `/api/properties/${id}`, { method: "PATCH", body: { name: "x" } }), ctx(id))).status).toBe(404);
  });
});
