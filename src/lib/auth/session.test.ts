import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { createSession, readSession, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth/session";

describe("sessions", () => {
  it("round-trips the claims", async () => {
    const token = await createSession({ userId: "u1", activeOrganizationId: "o1" });
    expect(await readSession(token)).toEqual({ userId: "u1", activeOrganizationId: "o1" });
  });

  it("allows a session with no active organization", async () => {
    const token = await createSession({ userId: "u1" });
    expect(await readSession(token)).toEqual({ userId: "u1" });
  });

  it("rejects a token signed with another secret", async () => {
    const forged = await new SignJWT({ userId: "u1" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("a-completely-different-secret-value-123456"));
    expect(await readSession(forged)).toBeNull();
  });

  it("rejects a tampered token", async () => {
    const token = await createSession({ userId: "u1" });
    const tampered = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA");
    expect(await readSession(tampered)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const old = new Date(Date.now() - 31 * 24 * 3600 * 1000);
    const token = await createSession({ userId: "u1" }, { now: old });
    expect(await readSession(token)).toBeNull();
  });

  it("rejects missing or garbage input", async () => {
    expect(await readSession(undefined)).toBeNull();
    expect(await readSession("")).toBeNull();
    expect(await readSession("not.a.jwt")).toBeNull();
  });

  it("uses a strict httpOnly cookie", () => {
    const opts = sessionCookieOptions();
    expect(SESSION_COOKIE).toBe("occupi_session");
    expect(opts).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", domain: "occupi.localhost" });
  });
});
