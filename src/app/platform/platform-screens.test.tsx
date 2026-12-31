/** Opens every super admin screen, on real and on sample data, so a broken query or screen shows up here. */
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SAMPLE_COOKIE } from "@/components/platform/sample-cookie";
import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import { adminDb, db } from "@/lib/db/client";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";

const request = { token: "", sample: false };

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => {
      if (name === SESSION_COOKIE && request.token) return { name, value: request.token };
      if (name === SAMPLE_COOKIE && request.sample) return { name, value: "1" };
      return undefined;
    },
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
    usePathname: () => "/platform",
  };
});

let host: TestOrg;
let adminUserId = "";
beforeAll(async () => {
  host = await makeOrg(["OWNER"]);
  const email = `screens-${Date.now()}@occupi.test`;
  process.env.PLATFORM_ADMIN_EMAILS = email;
  adminUserId = (await adminDb.user.create({ data: { email } })).id;
});
afterAll(async () => {
  await adminDb.user.delete({ where: { id: adminUserId } }).catch(() => {});
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

type Page = (props: never) => Promise<ReactElement> | ReactElement;
async function open(load: () => Promise<{ default: unknown }>, props: Record<string, unknown> = {}) {
  const page = (await load()).default as Page;
  return renderToStaticMarkup(await page(props as never));
}

const screens: [string, () => Promise<{ default: unknown }>, () => Record<string, unknown>][] = [
  ["Home", () => import("./page"), () => ({})],
  ["Businesses", () => import("./businesses/page"), () => ({ searchParams: Promise.resolve({ show: "all" }) })],
  ["one business", () => import("./businesses/[id]/page"), () => ({ params: Promise.resolve({ id: request.sample ? "sample-1" : host.organizationId }) })],
  ["Money", () => import("./money/page"), () => ({})],
  ["Activity", () => import("./activity/page"), () => ({})],
  ["System", () => import("./system/page"), () => ({})],
  ["How to use", () => import("./help/page"), () => ({})],
];

describe("super admin screens", () => {
  it.each(screens)("opens %s on real and sample data", async (_name, load, props) => {
    request.token = await createSession({ userId: adminUserId });
    for (const sample of [false, true]) {
      request.sample = sample;
      expect((await open(load, props())).length).toBeGreaterThan(100);
    }
  });

  it("frames the screens with the menu and says when the data is made up", async () => {
    request.token = await createSession({ userId: adminUserId });
    request.sample = true;
    const Layout = (await import("./layout")).default;
    const html = renderToStaticMarkup(await Layout({ children: <p>inside</p> }));
    expect(html).toContain("Super admin");
    expect(html).toContain("made-up businesses");
    expect(html).toContain("inside");
  });

  it.each(screens)("keeps %s from a host who is not a platform admin", async (_name, load, props) => {
    request.sample = false;
    request.token = await createSession({ userId: host.actor("OWNER").userId });
    await expect(open(load, props())).rejects.toThrow("NOT_FOUND");
  });
});
