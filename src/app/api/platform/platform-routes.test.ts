import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import { adminDb, db } from "@/lib/db/client";
import { apiRequest, cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { GET as listGET } from "./organizations/route";
import { PATCH } from "./organizations/[id]/route";
import { POST as payPOST } from "./organizations/[id]/payments/route";
import { GET as billingGET } from "../billing/route";
import { GET as invoiceGET } from "../billing/invoices/[id]/route";
import { LimitError } from "@/lib/billing/entitlements";
import { errorResponse } from "@/lib/auth/api-guard";

let host: TestOrg;
let adminUserId = "";
beforeAll(async () => {
  host = await makeOrg(["OWNER"], { plan: "FREE" });
  const email = `admin-${Date.now()}@occupi.test`;
  process.env.PLATFORM_ADMIN_EMAILS = email;
  adminUserId = (await adminDb.user.create({ data: { email } })).id;
});
afterAll(async () => {
  await adminDb.user.delete({ where: { id: adminUserId } }).catch(() => {});
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

const as = async (userId: string | null, path: string, init: { method?: string; body?: unknown } = {}) =>
  new NextRequest(`http://localhost:3000${path}`, {
    method: init.method ?? "GET",
    headers: { "content-type": "application/json", ...(userId ? { cookie: `${SESSION_COOKIE}=${await createSession({ userId })}` } : {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
const adminId = () => adminUserId;
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

describe("platform routes", () => {
  it("401 signed out, 403 for a host owner who is not a platform admin", async () => {
    expect((await listGET(await as(null, "/api/platform/organizations"))).status).toBe(401);
    expect((await listGET(await as(host.actor("OWNER").userId, "/api/platform/organizations"))).status).toBe(403);
    expect((await PATCH(await as(host.actor("OWNER").userId, "/x", { method: "PATCH", body: { plan: "PRO" } }), ctx(host.organizationId))).status).toBe(403);
    expect((await payPOST(await as(host.actor("OWNER").userId, "/x", { method: "POST", body: {} }), ctx(host.organizationId))).status).toBe(403);
    expect((await adminDb.subscription.findUnique({ where: { organizationId: host.organizationId } }))?.plan).not.toBe("PRO");
  });
  it("lets a platform admin list, record a payment, and suspend", async () => {
    const list = await listGET(await as(adminId(), "/api/platform/organizations"));
    expect(list.status).toBe(200);
    expect((await list.json()).organizations.some((o: { id: string }) => o.id === host.organizationId)).toBe(true);

    const pay = await payPOST(await as(adminId(), "/x", { method: "POST", body: { baseAmountPaise: 99_900, properties: 1, reference: "UTR-R1", paidOn: new Date().toISOString(), months: 1 } }), ctx(host.organizationId));
    expect(pay.status).toBe(200);
    expect((await pay.json()).invoiceNumber).toMatch(/^OCC\//);
    expect((await payPOST(await as(adminId(), "/x", { method: "POST", body: { baseAmountPaise: -5, properties: 1, reference: "UTR-R2", paidOn: new Date().toISOString(), months: 1 } }), ctx(host.organizationId))).status).toBe(400);

    const sus = await PATCH(await as(adminId(), "/x", { method: "PATCH", body: { status: "SUSPENDED", reason: "test" } }), ctx(host.organizationId));
    expect(sus.status).toBe(200);
    expect((await billingGET(await apiRequest(host, host.actor("OWNER"), "/api/billing"))).status).toBe(403); // suspended: closed to members
    await PATCH(await as(adminId(), "/x", { method: "PATCH", body: { status: "ACTIVE" } }), ctx(host.organizationId));
  });
  it("host billing routes: summary and own invoice only", async () => {
    const res = await billingGET(await apiRequest(host, host.actor("OWNER"), "/api/billing"));
    const body = await res.json();
    expect(body.plan).toBe("PRO");
    const id = body.invoices[0].id;
    const html = await invoiceGET(await apiRequest(host, host.actor("OWNER"), `/api/billing/invoices/${id}`), ctx(id));
    expect(html.status).toBe(200);
    expect(await html.text()).toContain("Tax invoice");
    const other = await makeOrg(["OWNER"]);
    expect((await invoiceGET(await apiRequest(other, other.actor("OWNER"), `/api/billing/invoices/${id}`), ctx(id))).status).toBe(404);
  });
  it("maps a plan limit to HTTP 402 with the limit name", async () => {
    const res = errorResponse(new LimitError("properties"));
    expect(res.status).toBe(402);
    expect(await res.json()).toEqual({ error: "LIMIT_REACHED", limit: "properties" });
  });
});
