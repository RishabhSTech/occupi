import "server-only";
import { decodeJwt, jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "occupi_session";
const SESSION_DAYS = 30;

export type SessionClaims = {
  userId: string;
  activeOrganizationId?: string;
  /** The session came from an emailed code, so it proves the mailbox was just opened. */
  emailVerified?: boolean;
};

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 characters");
  return new TextEncoder().encode(secret);
}

/** Signs a 30-day session token (HS256). `opts.now` exists for tests. */
export async function createSession(claims: SessionClaims, opts: { now?: Date } = {}): Promise<string> {
  const issuedAt = Math.floor((opts.now ?? new Date()).getTime() / 1000);
  const payload: Record<string, unknown> = { userId: claims.userId };
  if (claims.activeOrganizationId) payload.activeOrganizationId = claims.activeOrganizationId;
  if (claims.emailVerified) payload.emailVerified = true;
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + SESSION_DAYS * 24 * 3600)
    .sign(secretKey());
}

/** Verifies a token; returns null for anything missing, forged, tampered or expired. */
export async function readSession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (typeof payload.userId !== "string") return null;
    const org = payload.activeOrganizationId;
    return typeof org === "string" ? { userId: payload.userId, activeOrganizationId: org } : { userId: payload.userId };
  } catch {
    return null;
  }
}

/** Whether this session came from an emailed code used within the last `maxAgeMs`. */
export async function verifiedByCodeWithin(token: string | undefined, maxAgeMs: number, now = Date.now()): Promise<boolean> {
  if (!token || !(await readSession(token))) return false;
  const payload = decodeJwt(token); // signature already checked above
  return payload.emailVerified === true && typeof payload.iat === "number" && now - payload.iat * 1000 <= maxAgeMs;
}

/** Domain without port, so one sign-in covers every <org>.<root> subdomain. */
function cookieDomain(): string | undefined {
  const root = process.env.APP_ROOT_DOMAIN?.split(":")[0];
  return root || undefined;
}

export function sessionCookieOptions() {
  return {
    domain: cookieDomain(),
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 3600,
  };
}
