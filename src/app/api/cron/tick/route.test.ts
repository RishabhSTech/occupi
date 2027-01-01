import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/jobs/tick", () => ({ runTick: vi.fn(async () => ({ feeds: 2, mailboxes: 1, errors: 0 })) }));
vi.mock("@/lib/jobs/statements", () => ({ sendMonthlyStatements: vi.fn(async () => ({ sent: 1, errors: 0 })) }));
import { runTick } from "@/lib/jobs/tick";
import { GET, POST } from "./route";

const req = (method: string, auth?: string) =>
  new NextRequest("http://localhost:3000/api/cron/tick", { method, headers: auth ? { authorization: auth } : {} });
const saved = process.env.CRON_SECRET;
beforeEach(() => {
  process.env.CRON_SECRET = "right-secret";
  vi.mocked(runTick).mockClear();
});
afterEach(() => {
  process.env.CRON_SECRET = saved;
});

describe("/api/cron/tick", () => {
  it("rejects a missing or wrong secret without running anything", async () => {
    expect((await GET(req("GET"))).status).toBe(401);
    expect((await POST(req("POST", "Bearer wrong-secret"))).status).toBe(401);
    expect((await POST(req("POST", "right-secret"))).status).toBe(401);
    expect(runTick).not.toHaveBeenCalled();
  });
  it("is unavailable when no secret is configured, even for an empty bearer", async () => {
    delete process.env.CRON_SECRET;
    expect((await GET(req("GET", "Bearer "))).status).toBe(503);
    expect(runTick).not.toHaveBeenCalled();
  });
  it("runs the tick with the right secret and returns the summary", async () => {
    const res = await GET(req("GET", "Bearer right-secret"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ feeds: 2, mailboxes: 1, errors: 0, statements: 1 });
    expect((await POST(req("POST", "Bearer right-secret"))).status).toBe(200);
  });
});
