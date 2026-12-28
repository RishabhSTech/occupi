import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { createProperty, setPropertyStatus } from "@/lib/property/properties";
import { apiRequest, cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";

const login = vi.hoisted(() => ({ ok: true as boolean }));
vi.mock("@/lib/mailbox/imap", () => ({
  imapFetcher: { testLogin: async () => (login.ok ? { ok: true } : { ok: false, error: "Login rejected" }), fetchNew: async () => [] },
}));
vi.mock("@/lib/ical/feeds", async (orig) => ({ ...(await orig<typeof import("@/lib/ical/feeds")>()), syncFeed: vi.fn(async () => ({ ok: true, added: 1, removed: 0, conflicts: 0, events: 1 })) }));

import { GET as exportGET, POST as exportPOST } from "./export/route";
import { DELETE as feedDELETE, POST as feedPOST } from "./feeds/[id]/route";
import { GET as feedsGET, POST as feedsPOST } from "./feeds/route";
import { DELETE as mailboxDELETE, GET as mailboxGET, POST as mailboxPOST } from "./mailbox/route";
import { GET as reviewGET } from "./needs-review/route";
import { GET as icalGET } from "@/app/ical/[token]/route";

let a: TestOrg;
let b: TestOrg;
let unitId: string;
let propertyId: string;
const PASSWORD = "p@ss-ROUTE-SECRET";
const URL1 = "https://www.airbnb.com/calendar/ical/9.ics?s=ROUTETOKEN";
const mailboxBody = { email: "host@example.com", imapHost: "imap.example.com", imapPort: 993, imapSecure: true, password: PASSWORD };
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
  const res = await createProperty(a.actor("OWNER"), { name: "Route Integr Home", city: "Indore", state: "MP", maxGuests: 2, bedrooms: 1, bathrooms: 1, beds: 1, basePrice: 5000 });
  if (!res.ok) throw new Error("setup");
  propertyId = res.property.id;
  await setPropertyStatus(a.actor("OWNER"), propertyId, "ACTIVE");
  unitId = (await adminDb.unit.findFirstOrThrow({ where: { propertyId } })).id;
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("authentication", () => {
  it("answers 401 to anonymous callers and 403 to non-members on every route", async () => {
    const handlers: [string, (r: never) => Promise<Response>, string][] = [
      ["/api/integrations/mailbox", mailboxGET as never, "GET"],
      ["/api/integrations/feeds", feedsGET as never, "GET"],
      ["/api/integrations/export?propertyId=x", exportGET as never, "GET"],
      ["/api/integrations/needs-review", reviewGET as never, "GET"],
    ];
    for (const [path, handler, method] of handlers) {
      expect((await handler((await apiRequest(a, null, path, { method })) as never)).status).toBe(401);
      expect((await handler((await apiRequest(a, b.actor("OWNER"), path, { method })) as never)).status).toBe(403);
    }
  });
});

describe("mailbox", () => {
  it("rejects bad logins without saving, then connects and never echoes the password", async () => {
    login.ok = false;
    const bad = await mailboxPOST(await apiRequest(a, a.actor("OWNER"), "/api/integrations/mailbox", { method: "POST", body: mailboxBody }));
    expect(bad.status).toBe(400);
    expect(await adminDb.mailboxConnection.count({ where: { organizationId: a.organizationId } })).toBe(0);
    login.ok = true;
    const ok = await mailboxPOST(await apiRequest(a, a.actor("OWNER"), "/api/integrations/mailbox", { method: "POST", body: mailboxBody }));
    expect(ok.status).toBe(201);
    const text = JSON.stringify(await (await mailboxGET(await apiRequest(a, a.actor("STAFF"), "/api/integrations/mailbox"))).json()) + JSON.stringify(await ok.json());
    expect(text).not.toContain("ROUTE-SECRET");
    expect(text).not.toContain("v1:");
    expect(text).toContain("host@example.com");
  });
  it("is closed to staff for connecting and disconnecting", async () => {
    expect((await mailboxPOST(await apiRequest(a, a.actor("STAFF"), "/api/integrations/mailbox", { method: "POST", body: mailboxBody }))).status).toBe(403);
    expect((await mailboxDELETE(await apiRequest(a, a.actor("STAFF"), "/api/integrations/mailbox", { method: "DELETE" }))).status).toBe(403);
    expect((await mailboxDELETE(await apiRequest(a, a.actor("OWNER"), "/api/integrations/mailbox", { method: "DELETE" }))).status).toBe(200);
  });
});

describe("feeds", () => {
  it("adds, lists without the URL, syncs at most once a minute and removes", async () => {
    const created = await feedsPOST(await apiRequest(a, a.actor("OWNER"), "/api/integrations/feeds", { method: "POST", body: { unitId, source: "AIRBNB", url: URL1 } }));
    expect(created.status).toBe(201);
    const { feed } = await created.json();
    const listed = JSON.stringify(await (await feedsGET(await apiRequest(a, a.actor("STAFF"), `/api/integrations/feeds?propertyId=${propertyId}`))).json());
    expect(listed).not.toContain("ROUTETOKEN");
    expect(listed).toContain("www.airbnb.com");
    const sync = async () => feedPOST(await apiRequest(a, a.actor("OWNER"), `/api/integrations/feeds/${feed.id}`, { method: "POST", body: { action: "sync" } }), ctx(feed.id));
    expect((await sync()).status).toBe(200);
    expect((await sync()).status).toBe(429);
    expect((await feedDELETE(await apiRequest(a, a.actor("OWNER"), `/api/integrations/feeds/${feed.id}`, { method: "DELETE" }), ctx(feed.id))).status).toBe(200);
  });
  it("refuses private and plain-http URLs", async () => {
    for (const url of ["https://127.0.0.1/x.ics", "http://example.com/x.ics", "https://10.0.0.5/x.ics"]) {
      const res = await feedsPOST(await apiRequest(a, a.actor("OWNER"), "/api/integrations/feeds", { method: "POST", body: { unitId, source: "AGODA", url } }));
      expect(res.status).toBe(400);
    }
  });
});

describe("export links", () => {
  it("creates a working link, and rotating invalidates the old one", async () => {
    const make = async () => (await (await exportPOST(await apiRequest(a, a.actor("MANAGER"), "/api/integrations/export", { method: "POST", body: { unitId, source: "BOOKING_COM" } }))).json()).path as string;
    const p1 = await make();
    const fetchIcal = (path: string) => icalGET(new Request(`http://localhost${path}`) as never, { params: Promise.resolve({ token: path.replace("/ical/", "") }) });
    expect((await fetchIcal(p1)).status).toBe(200);
    const p2 = await make();
    expect((await fetchIcal(p1)).status).toBe(404);
    expect((await fetchIcal(p2)).status).toBe(200);
    const links = await (await exportGET(await apiRequest(a, a.actor("OWNER"), `/api/integrations/export?propertyId=${propertyId}`))).json();
    expect(links.links[0].path).toBe(p2);
    expect((await exportGET(await apiRequest(a, a.actor("STAFF"), `/api/integrations/export?propertyId=${propertyId}`))).status).toBe(403);
  });
});

describe("needs review", () => {
  it("lists only the organization's own set-aside emails", async () => {
    const row = (organizationId: string, id: string, status: "NEEDS_REVIEW" | "PROCESSED") =>
      adminDb.processedEmail.create({ data: { organizationId, emailMessageId: id, receivedAt: new Date(), fromAddress: "x@airbnb.com", subject: id, classification: "OTHER", status, error: status === "NEEDS_REVIEW" ? "why" : null } });
    await row(a.organizationId, "a-review", "NEEDS_REVIEW");
    await row(a.organizationId, "a-done", "PROCESSED");
    await row(b.organizationId, "b-review", "NEEDS_REVIEW");
    const { emails } = await (await reviewGET(await apiRequest(a, a.actor("STAFF"), "/api/integrations/needs-review"))).json();
    expect(emails.map((e: { subject: string }) => e.subject)).toEqual(["a-review"]);
  });
});
