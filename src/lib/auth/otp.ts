import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { signInCodeEmail } from "@/lib/email/platform";
import { type EmailSender, getEmailSender } from "@/lib/email/send";

const CODE_TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;
const MAX_REQUESTS_PER_HOUR = 5;

function normaliseEmail(raw: string): string | null {
  const parsed = z.email().safeParse(raw.trim().toLowerCase());
  return parsed.success ? parsed.data : null;
}

/** HMAC keyed by AUTH_SECRET so a leaked table cannot be brute-forced offline. */
function hashCode(identifier: string, code: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`${identifier}:${code}`).digest("hex");
}

export type RequestOtpResult = { ok: true } | { ok: false; reason: "RATE_LIMITED" | "INVALID_EMAIL" };

export async function requestOtp(
  email: string,
  now: Date = new Date(),
  sender: EmailSender = getEmailSender(),
): Promise<RequestOtpResult> {
  const identifier = normaliseEmail(email);
  if (!identifier) return { ok: false, reason: "INVALID_EMAIL" };

  const recent = await db.otpCode.count({
    where: { identifier, createdAt: { gt: new Date(now.getTime() - 3600_000) } },
  });
  if (recent >= MAX_REQUESTS_PER_HOUR) return { ok: false, reason: "RATE_LIMITED" };

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.otpCode.create({
    data: {
      identifier,
      codeHash: hashCode(identifier, code),
      expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      createdAt: now,
    },
  });
  const message = signInCodeEmail(code, CODE_TTL_MS / 60_000);
  await sender.send(identifier, message.subject, message.text, { html: message.html });
  return { ok: true };
}

export type VerifyOtpResult =
  | { ok: true; userId: string; isNewUser: boolean }
  | { ok: false; reason: "INVALID" | "EXPIRED" | "TOO_MANY_ATTEMPTS" };

export async function verifyOtp(email: string, code: string, now: Date = new Date()): Promise<VerifyOtpResult> {
  const identifier = normaliseEmail(email);
  if (!identifier || !/^\d{6}$/.test(code)) return { ok: false, reason: "INVALID" };

  // Only the newest unused code counts; requesting a new one supersedes older ones.
  const row = await db.otpCode.findFirst({
    where: { identifier, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!row) return { ok: false, reason: "INVALID" };
  if (row.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "TOO_MANY_ATTEMPTS" };
  if (row.expiresAt <= now) return { ok: false, reason: "EXPIRED" };

  // Count the attempt before comparing: parallel guesses then cannot all slip under the limit.
  const counted = await db.otpCode.updateMany({
    where: { id: row.id, attempts: { lt: MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0) return { ok: false, reason: "TOO_MANY_ATTEMPTS" };

  const expected = Buffer.from(row.codeHash, "hex");
  const actual = Buffer.from(hashCode(identifier, code), "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return { ok: false, reason: "INVALID" };

  // Single use: only one concurrent verifier can flip consumedAt.
  const consumed = await db.otpCode.updateMany({
    where: { id: row.id, consumedAt: null },
    data: { consumedAt: now },
  });
  if (consumed.count === 0) return { ok: false, reason: "INVALID" };

  const existing = await db.user.findUnique({ where: { email: identifier } });
  if (existing) return { ok: true, userId: existing.id, isNewUser: false };
  try {
    const created = await db.user.create({ data: { email: identifier } });
    return { ok: true, userId: created.id, isNewUser: true };
  } catch {
    const raced = await db.user.findUniqueOrThrow({ where: { email: identifier } });
    return { ok: true, userId: raced.id, isNewUser: false };
  }
}
