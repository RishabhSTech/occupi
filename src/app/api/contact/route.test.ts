import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setEmailSender } from "@/lib/email/send";
import { POST } from "./route";

const post = (body: unknown, ip = "1.1.1.1") =>
  POST(new NextRequest("http://localhost/api/contact", { method: "POST", body: JSON.stringify(body), headers: { "x-forwarded-for": ip } }));
const good = { name: "Asha", email: "asha@example.com", message: "How do I move my bookings in?" };

afterEach(() => {
  setEmailSender(null);
  vi.unstubAllEnvs();
});

describe("POST /api/contact", () => {
  it("emails support, ignores the honeypot, rejects bad input and limits repeats", async () => {
    vi.stubEnv("SUPPORT_EMAIL", "help@example.com");
    const send = vi.fn(async () => {});
    setEmailSender({ send });
    expect((await post(good)).status).toBe(200);
    expect(send).toHaveBeenCalledWith("help@example.com", "Occupi contact form", expect.stringContaining("asha@example.com"));
    expect((await post({ ...good, website: "spam" })).status).toBe(200);
    expect(send).toHaveBeenCalledTimes(1);
    expect((await post({ ...good, email: "nope" })).status).toBe(400);
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await post(good, "2.2.2.2")).status);
    expect(statuses.at(-1)).toBe(429);
  });
  it("says so when no support address is configured", async () => {
    vi.stubEnv("SUPPORT_EMAIL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "");
    expect((await post(good)).status).toBe(503);
  });
});
