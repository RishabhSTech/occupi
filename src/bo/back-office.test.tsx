/**
 * Opens every back-office screen and drives the main forms against a real database, so a broken
 * query or a missing record shows up here and not in front of a host.
 */
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import { adminDb, db } from "@/lib/db/client";
import { loadTestData } from "@/lib/onboarding/test-data";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";

const request = { headers: new Headers(), token: "" };

vi.mock("next/headers", () => ({
  headers: async () => request.headers,
  cookies: async () => ({
    get: (name: string) => (name === SESSION_COOKIE && request.token ? { name, value: request.token } : undefined),
  }),
}));
vi.mock("next/navigation", () => {
  const stop = (what: string) => () => {
    throw new Error(what);
  };
  return {
    redirect: (to: string) => {
      throw new Error(`REDIRECT ${to}`);
    },
    notFound: stop("NOT_FOUND"),
    forbidden: stop("FORBIDDEN"),
    useRouter: () => ({ push() {}, replace() {}, refresh() {}, back() {}, prefetch() {} }),
    usePathname: () => "/admin",
    useSearchParams: () => new URLSearchParams(),
  };
});
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));

let a: TestOrg;
let b: TestOrg;
let villa: { id: string; unitId: string };

/** Acts as this business's owner for the requests that follow. */
async function signIn(org: TestOrg) {
  request.headers = new Headers({ "x-org-slug": org.slug });
  request.token = await createSession({ userId: org.actor("OWNER").userId });
}

beforeAll(async () => {
  a = await makeOrg(["OWNER", "MANAGER", "STAFF"]);
  b = await makeOrg(["OWNER"]);
  await loadTestData(a.actor("OWNER"));
  const home = await adminDb.property.findFirstOrThrow({
    where: { organizationId: a.organizationId, slug: "sample-villa" },
    select: { id: true, units: { select: { id: true } } },
  });
  villa = { id: home.id, unitId: home.units[0].id };
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

type Props = { params: Promise<Record<string, string>>; searchParams: Promise<Record<string, string>> };
type Page = (props: never) => Promise<ReactElement> | ReactElement;

/** The layout supplies the quick-add sheets around every screen. */
async function framed(content: ReactElement) {
  const { QuickAddProvider } = await import("@/bo/components/admin/quick-add");
  const data = { role: "SUPER_ADMIN" as const, userId: "test", properties: [], categories: [], staff: [], payers: [] };
  return renderToStaticMarkup(<QuickAddProvider data={data}>{content}</QuickAddProvider>);
}

async function open(load: () => Promise<{ default: unknown }>, params: Record<string, string> = {}, search: Record<string, string> = {}) {
  const page = (await load()).default as Page;
  const props: Props = { params: Promise.resolve(params), searchParams: Promise.resolve(search) };
  return framed(await page(props as never));
}

describe("back office screens", () => {
  const screens: [string, () => Promise<{ default: unknown }>, Record<string, string>?][] = [
    ["home", () => import("@/app/admin/page")],
    ["properties", () => import("@/app/admin/properties/page")],
    ["new property", () => import("@/app/admin/properties/new/page")],
    ["reservations", () => import("@/app/admin/reservations/page")],
    ["new reservation", () => import("@/app/admin/reservations/new/page")],
    ["calendar", () => import("@/app/admin/calendar/page")],
    ["month calendar", () => import("@/app/admin/calendar/page"), { view: "month" }],
    ["messages", () => import("@/app/admin/messages/page")],
    ["guests", () => import("@/app/admin/guests/page")],
    ["reviews", () => import("@/app/admin/reviews/page")],
    ["finance", () => import("@/app/admin/finance/page")],
    ["revenue", () => import("@/app/admin/finance/revenue/page")],
    ["expenses", () => import("@/app/admin/finance/expenses/page")],
    ["extra income", () => import("@/app/admin/finance/extra-income/page")],
    ["analytics", () => import("@/app/admin/analytics/page")],
    ["operations", () => import("@/app/admin/operations/page")],
    ["stakeholders", () => import("@/app/admin/stakeholders/page")],
    ["team", () => import("@/app/admin/users/page")],
    ["settings", () => import("@/app/admin/settings/page")],
    ["pricing", () => import("@/app/admin/pricing/page")],
    ["help", () => import("@/app/admin/help/page")],
    ["site", () => import("@/app/admin/site/page")],
    ["share", () => import("@/app/admin/share/page")],
    ["integrations", () => import("@/app/admin/integrations/page")],
    ["billing", () => import("@/app/admin/billing/page")],
  ];

  for (const [name, load, search] of screens) {
    it(`opens ${name} with test data and empty`, async () => {
      for (const org of [a, b]) {
        await signIn(org);
        expect(await open(load, {}, search)).not.toBe("");
      }
    });
  }

  it("opens one home and its money page", async () => {
    await signIn(a);
    expect(await open(() => import("@/app/admin/properties/[id]/page"), { id: villa.id })).toContain("Sample Villa");
    expect(await open(() => import("@/app/admin/properties/[id]/listing/page"), { id: villa.id })).not.toBe("");
    expect(await open(() => import("@/app/admin/finance/property/[id]/page"), { id: villa.id })).toContain("Sample Villa");
  });

  it("builds the frame around the screens", async () => {
    await signIn(a);
    const layout = (await import("@/app/admin/layout")).default as (props: { children: string }) => Promise<ReactElement>;
    expect(renderToStaticMarkup(await layout({ children: "inside" }))).toContain("inside");
  });
});

describe("back office records", () => {
  const send = (path: string, body: unknown, method = "POST") =>
    new Request(`http://occupi.localhost:3000${path}`, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const get = (path: string) => new Request(`http://occupi.localhost:3000${path}`);
  const today = new Date().toISOString().slice(0, 10);

  async function ok(response: Response) {
    const text = await response.text();
    expect(`${response.status} ${response.ok ? "" : text}`.trim()).toBe("200");
    return text;
  }

  it("posts bookings to the books once and keeps businesses apart", async () => {
    const { syncLedger } = await import("@/bo/lib/finance/ledger");
    await signIn(a);
    await syncLedger();
    const posted = await adminDb.transaction.count({ where: { organizationId: a.organizationId, type: "REVENUE" } });
    expect(posted).toBeGreaterThan(0);
    await syncLedger();
    expect(await adminDb.transaction.count({ where: { organizationId: a.organizationId, type: "REVENUE" } })).toBe(posted);
    await signIn(b);
    await syncLedger();
    const { db: scoped } = await import("@/bo/lib/db");
    expect(await scoped.transaction.count()).toBe(0);
    expect(await scoped.property.findUnique({ where: { id: villa.id } })).toBeNull();
  });

  it("records money, reviews and jobs", async () => {
    await signIn(a);
    const category = await adminDb.transactionCategory.findFirstOrThrow({
      where: { organizationId: a.organizationId, group: "ONE_TIME_EXPENSE", name: "Plumbing" },
    });
    const rent = await adminDb.transactionCategory.findFirstOrThrow({
      where: { organizationId: a.organizationId, group: "RECURRING_EXPENSE", name: "Rent" },
    });
    const expenses = await import("@/app/api/admin/expenses/route");
    await ok(await expenses.POST(send("/api/admin/expenses", { propertyId: villa.id, categoryId: category.id, amount: 500, date: today })));
    await ok(await expenses.POST(send("/api/admin/expenses", { propertyId: villa.id, categoryId: rent.id, amount: 9000, date: today, frequency: "MONTHLY" })));
    const budgets = await import("@/app/api/admin/budgets/route");
    await ok(await budgets.POST(send("/api/admin/budgets", { propertyId: villa.id, categoryId: rent.id, amount: 10000 })));
    const reviews = await import("@/app/api/admin/reviews/route");
    await ok(await reviews.POST(send("/api/admin/reviews", { propertyId: villa.id, rating: 4, authorName: "Ravi", body: "A quiet and clean stay." })));
    const cleaning = await import("@/app/api/admin/operations/cleaning/route");
    await ok(await cleaning.POST(send("/api/admin/operations/cleaning", { propertyId: villa.id, scheduledDate: today })));
    const maintenance = await import("@/app/api/admin/operations/maintenance/route");
    await ok(await maintenance.POST(send("/api/admin/operations/maintenance", { propertyId: villa.id, title: "Loose door handle" })));
    const messages = await import("@/app/api/admin/messages/log/route");
    await ok(await messages.POST(send("/api/admin/messages/log", { source: "AIRBNB", guestName: "Sana", body: "Is there parking?" })));
    const reports = await import("@/app/api/admin/reports/route");
    expect(await ok(await reports.GET(get("/api/admin/reports?type=portfolio")))).toContain("Sample Villa");
    expect(await ok(await reports.GET(get("/api/admin/reports?type=transactions")))).toContain("Plumbing");
    const search = await import("@/app/api/admin/search/route");
    expect(await ok(await search.GET(get("/api/admin/search?q=test")))).toContain("guests");
  });

  it("takes a booking by hand and removes it with everything on it", async () => {
    await signIn(a);
    const reservations = await import("@/app/api/admin/reservations/route");
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
    const made = await ok(
      await reservations.POST(
        send("/api/admin/reservations", {
          propertyId: villa.id, unitId: villa.unitId, checkIn: day(40), checkOut: day(42), adults: 2,
          name: "Walk In", phone: "+91 90000 00000", grossRevenue: 8000, platformFee: 200, advancePaid: 1000,
        }),
      ),
    );
    const { id } = JSON.parse(made) as { id: string };
    const { syncLedger } = await import("@/bo/lib/finance/ledger");
    await syncLedger();
    expect(await adminDb.transaction.count({ where: { reservationId: id } })).toBeGreaterThan(0);
    const one = await import("@/app/api/admin/reservations/[id]/route");
    const context = { params: Promise.resolve({ id }) };
    const cancel = await import("@/app/api/admin/reservations/[id]/cancel/route");
    await ok(await cancel.POST(send(`/api/admin/reservations/${id}/cancel`, {}), context));
    await ok(await one.DELETE(get(`/api/admin/reservations/${id}`), context));
    expect(await adminDb.reservation.count({ where: { id } })).toBe(0);
    expect(await adminDb.transaction.count({ where: { reservationId: id } })).toBe(0);
  });

  it("adds a home owner, shows them and removes them", async () => {
    await signIn(a);
    const owners = await import("@/app/api/admin/stakeholders/route");
    const made = await ok(
      await owners.POST(send("/api/admin/stakeholders", { name: "Iqbal", type: "OWNER", contact: "+91 90000 00001", propertyId: villa.id, investmentAmount: 250000, ownershipPercent: 40 })),
    );
    expect(await open(() => import("@/app/admin/stakeholders/page"))).toContain("Iqbal");
    await ok(await owners.DELETE(get(`/api/admin/stakeholders?id=${(JSON.parse(made) as { id: string }).id}`)));
    expect(await adminDb.stakeholderProperty.count({ where: { organizationId: a.organizationId } })).toBe(0);
  });

  it("lets the owner add and remove a team member", async () => {
    await signIn(a);
    const users = await import("@/app/api/admin/users/route");
    const email = `cleaner-${a.slug}@example.com`;
    await ok(await users.POST(send("/api/admin/users", { name: "Kamla", email, role: "CLEANER" })));
    const person = await adminDb.user.findUniqueOrThrow({ where: { email } });
    await ok(await users.DELETE(get(`/api/admin/users?id=${person.id}`)));
    await adminDb.user.delete({ where: { id: person.id } });
  });
});
